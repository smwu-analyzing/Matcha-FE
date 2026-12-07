import { ApiError } from "../api/client";
import {
  registerPushInstallation,
  saveNotificationPreferences,
  unregisterPushInstallation,
} from "../api/notifications";
import { preparePush, resetPush } from "../lib/firebase";
import { reconcileReservations } from "./alertReservation";
import { getInstallationId } from "../utils/installationId";
import {
  getNotificationState,
  loadAlertSettings,
  onAlertSettingsSaved,
} from "../utils/notification";

const REGISTERED_FID_KEY = "matcha:push-registered-fid";
// 등록 해제를 이미 확인했다는 표시. 다시 등록을 시도하면 지워요
const CLEANUP_DONE_KEY = "matcha:push-cleanup-done";
const DEBOUNCE_MS = 400;

const readRegisteredFid = (): string | null => {
  try {
    return localStorage.getItem(REGISTERED_FID_KEY);
  } catch {
    return null;
  }
};

const writeRegisteredFid = (fid: string | null) => {
  try {
    if (fid) localStorage.setItem(REGISTERED_FID_KEY, fid);
    else localStorage.removeItem(REGISTERED_FID_KEY);
  } catch {
    // 저장 실패는 무시해요 (다음 실행에서 다시 등록해요)
  }
};

// 앱 설정을 서버 형식으로 바꿔요 (서버가 모르는 필드를 보내면 422라서 정확히 이 3개만 보내요)
function toPreferences() {
  const { exitAlert, riskAlert, timing } = loadAlertSettings();
  return {
    exit_notification_enabled: exitAlert,
    last_train_risk_notification_enabled: riskAlert,
    advance_minutes: timing,
  };
}

const readCleanupDone = (): boolean => {
  try {
    return localStorage.getItem(CLEANUP_DONE_KEY) === "1";
  } catch {
    return false;
  }
};

const writeCleanupDone = (done: boolean) => {
  try {
    if (done) localStorage.setItem(CLEANUP_DONE_KEY, "1");
    else localStorage.removeItem(CLEANUP_DONE_KEY);
  } catch {
    // 저장 실패는 무시해요
  }
};

async function registerPush(installationId: string, retried = false) {
  const fid = await preparePush();
  if (!fid) return;
  if (readRegisteredFid() === fid) return;
  // 서버에 등록이 남을 수 있으니, 이후 권한이 꺼지면 다시 해제를 시도해요
  writeCleanupDone(false);
  try {
    await registerPushInstallation(installationId, fid);
    writeRegisteredFid(fid);
  } catch (error) {
    // 409: 이 FID가 이미 다른 설치에 연결되어 있어요. 새 FID를 받아서 한 번만 다시 등록해요
    if (error instanceof ApiError && error.status === 409) {
      if (!retried) {
        console.warn(
          "[notification] FID가 이미 등록되어 있어 새로 발급받아요.",
        );
        await resetPush();
        return registerPush(installationId, true);
      }
      console.warn("[notification] FID 등록 충돌이 계속돼요.");
      return;
    }
    throw error;
  }
}

// 브라우저 알림 권한이 꺼졌으면 서버 등록도 해제해요.
// 로컬 기록은 서버 등록 여부를 보장하지 않아서(응답이 유실될 수 있어요),
// 기록이 없어도 한 번은 해제를 시도하고 결과를 기억해요
async function unregisterIfRevoked(installationId: string) {
  if (readCleanupDone()) return;
  try {
    await unregisterPushInstallation(installationId);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }
  writeRegisteredFid(null);
  writeCleanupDone(true);
}

// 마지막으로 서버와 맞춘 상태 (권한 + 설정). 같으면 다시 보내지 않아요
let lastSynced: string | null = null;

// 알림 설정이 서버에 저장된 상태면 true (저장에 실패했으면 false)
async function syncNow(): Promise<boolean> {
  const installationId = getInstallationId();
  const state = getNotificationState();
  const preferences = toPreferences();
  const signature = `${state}:${JSON.stringify(preferences)}`;
  if (signature === lastSynced) return true;

  // 다른 상태로 바꾸는 요청을 시작하니 이전 완료 기록은 지워요.
  // 서버에는 적용됐는데 응답이 유실돼도, 예전 상태로 돌아갔을 때 요청이 생략되지 않아요
  lastSynced = null;

  if (state === "denied") {
    await unregisterIfRevoked(installationId);
    lastSynced = signature;
    return true;
  }
  // 알림을 허용하지 않은 사용자의 정보는 서버에 보내지 않아요
  if (state !== "granted") return true;

  const results = await Promise.allSettled([
    saveNotificationPreferences(installationId, preferences),
    registerPush(installationId),
  ]);
  let failed = false;
  for (const result of results) {
    if (result.status === "rejected") {
      failed = true;
      console.warn("[notification] 서버 동기화 실패", result.reason);
    }
  }
  // 실패했으면 기록하지 않아서, 다음 기회(창 복귀 등)에 다시 시도해요
  if (!failed) lastSynced = signature;
  // 예약은 서버에 저장이 확인된 알림 시간으로만 만들어요
  return results[0].status === "fulfilled";
}

// 동시에 여러 번 불려도 순서대로 한 번씩만 실행해요
let queue: Promise<void> = Promise.resolve();
const enqueueSync = () => {
  queue = queue
    // 알림을 끄는 경우: 푸시 등록이 해제되기 전에 서버 예약부터 취소해요
    .then(() => reconcileReservations(true))
    .catch((error) => {
      console.warn("[notification] 알림 예약 취소 실패", error);
    })
    .then(async () => {
      let saved = false;
      try {
        saved = await syncNow();
      } catch (error) {
        console.warn("[notification] 서버 동기화 실패", error);
      }
      // 설정·푸시 등록이 끝난 뒤에 알림 예약을 맞춰요
      if (saved) await reconcileReservations();
    })
    .catch((error) => {
      console.warn("[notification] 알림 예약 실패", error);
    });
};

// 귀가 계획을 확정했을 때 불러요. 설정과 같이 바로 서버에 맞춰요
export function requestReservationSync() {
  enqueueSync();
}

let timer: ReturnType<typeof setTimeout> | undefined;
const scheduleSync = () => {
  clearTimeout(timer);
  timer = setTimeout(enqueueSync, DEBOUNCE_MS);
};

let started = false;

// 앱이 시작될 때 한 번 불러요. 이미 허용한 사용자는 바로 동기화하고,
// 이후 설정이 바뀌거나, 브라우저 설정에서 권한을 바꾸고 돌아올 때도 서버에 반영해요.
export function initNotificationSync() {
  if (started) return;
  started = true;
  onAlertSettingsSaved(scheduleSync);
  // 브라우저 설정에서 알림 권한을 바꾸고 돌아오는 경우
  window.addEventListener("focus", scheduleSync);
  try {
    navigator.permissions
      ?.query({ name: "notifications" })
      .then((status) => status.addEventListener("change", scheduleSync))
      .catch(() => {});
  } catch {
    // Permissions API를 못 쓰면 창 복귀 때만 확인해요
  }
  enqueueSync();
}
