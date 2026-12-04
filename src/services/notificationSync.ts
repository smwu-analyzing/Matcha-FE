import { ApiError } from "../api/client";
import {
  registerPushInstallation,
  saveNotificationPreferences,
  unregisterPushInstallation,
} from "../api/notifications";
import { preparePush } from "../lib/firebase";
import { getInstallationId } from "../utils/installationId";
import {
  getNotificationState,
  loadAlertSettings,
  onAlertSettingsSaved,
} from "../utils/notification";

const REGISTERED_FID_KEY = "matcha:push-registered-fid";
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

// 앱 설정을 서버 형식으로 바꿔요
// TODO: 'riskAlert'(막차 위험 알림)와 서버의 '공연 종료 알림'이 같은 항목인지 확인 필요
function toPreferences() {
  const { exitAlert, riskAlert, timing } = loadAlertSettings();
  return {
    exit_notification_enabled: exitAlert,
    concert_end_notification_enabled: riskAlert,
    advance_minutes: timing,
  };
}

async function registerPush(installationId: string) {
  const fid = await preparePush();
  if (!fid) return;
  if (readRegisteredFid() === fid) return;
  try {
    await registerPushInstallation(installationId, fid);
    writeRegisteredFid(fid);
  } catch (error) {
    // 409: 이 FID가 이미 다른 설치에 연결되어 있어요. 다시 시도해도 같아서 기록만 남겨요
    if (error instanceof ApiError && error.status === 409) {
      console.warn("[notification] FID가 이미 등록되어 있어요.");
      return;
    }
    throw error;
  }
}

// 브라우저 알림 권한이 꺼졌으면 서버 등록도 해제해요
async function unregisterIfRevoked(installationId: string) {
  if (readRegisteredFid() === null) return;
  try {
    await unregisterPushInstallation(installationId);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }
  writeRegisteredFid(null);
}

async function syncNow() {
  const installationId = getInstallationId();
  const state = getNotificationState();

  if (state === "denied") {
    await unregisterIfRevoked(installationId);
    return;
  }
  // 알림을 허용하지 않은 사용자의 정보는 서버에 보내지 않아요
  if (state !== "granted") return;

  const results = await Promise.allSettled([
    saveNotificationPreferences(installationId, toPreferences()),
    registerPush(installationId),
  ]);
  for (const result of results) {
    if (result.status === "rejected") {
      console.warn("[notification] 서버 동기화 실패", result.reason);
    }
  }
}

// 동시에 여러 번 불려도 순서대로 한 번씩만 실행해요
let queue: Promise<void> = Promise.resolve();
const enqueueSync = () => {
  queue = queue.then(syncNow).catch((error) => {
    console.warn("[notification] 서버 동기화 실패", error);
  });
};

let timer: ReturnType<typeof setTimeout> | undefined;
const scheduleSync = () => {
  clearTimeout(timer);
  timer = setTimeout(enqueueSync, DEBOUNCE_MS);
};

let started = false;

// 앱이 시작될 때 한 번 불러요. 이미 허용한 사용자는 바로 동기화하고,
// 이후 설정이 바뀔 때마다 서버에 반영해요.
export function initNotificationSync() {
  if (started) return;
  started = true;
  onAlertSettingsSaved(scheduleSync);
  enqueueSync();
}
