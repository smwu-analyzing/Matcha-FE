import { ApiError } from "../api/client";
import {
  cancelExitNotification,
  cancelLastTrainRiskNotification,
  reserveExitNotification,
  reserveLastTrainRiskNotification,
} from "../api/notifications";
import { getInstallationId } from "../utils/installationId";
import { getNotificationState, loadAlertSettings } from "../utils/notification";

export type ReservationTarget = {
  performanceId: number;
  // 막차 위험 계산 기준 목적지 (기차를 타면 기차 출발역)
  destination: { latitude: number; longitude: number; name: string };
  // 공연 시작 시각(ISO). 귀가 계획과 같은 기준으로 만료시켜요
  showStartAt: string;
};

const TARGET_KEY = "matcha:alert-target";
const RESERVED_KEY = "matcha:alert-reservations";
const FAILED_KEY = "matcha:alert-failed";
// 공연 시작 후 이 기간이 지나면 확정한 계획은 버려요 (returnStore와 같아요)
const TARGET_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// 공연별로 서버에 만들어 둔 예약. 같은 조건이면 다시 보내지 않아요 (막차 위험 예약은 ODsay를 써요)
type Reserved = {
  exit: string | null;
  risk: string | null;
  // 서버가 알려준 퇴장 알림 예정 시각
  exitScheduledAt: string | null;
};
type ReservedMap = Record<string, Reserved>;

function readJson<T>(storage: Storage | undefined, key: string): T | null {
  try {
    const raw = storage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage | undefined, key: string, value: unknown) {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 실패는 무시해요
  }
}

const safeLocal = (): Storage | undefined => {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
};
const safeSession = (): Storage | undefined => {
  try {
    return sessionStorage;
  } catch {
    return undefined;
  }
};

let target: ReservationTarget | null | undefined;
let reserved: ReservedMap | undefined;
// 이번 방문에서 실패한 예약. 창 복귀 때마다 같은 요청을 반복하지 않아요 (ODsay 호출 횟수 보호)
let failed: Set<string> | undefined;
// 새로 확정할 때마다 올라가요. 이전 확정의 늦은 응답이 현재 상태를 바꾸지 못하게 해요
let generation = 0;

// 이전 빌드는 { at, target } 형태로 저장했어요. 새 형식으로 바꿔서 읽어요
// (공연 시작 시각은 저장해 둔 귀가 계획에서 가져와요)
function readSavedTarget(): ReservationTarget | null {
  const raw = readJson<
    Partial<ReservationTarget> & { target?: Partial<ReservationTarget> }
  >(safeLocal(), TARGET_KEY);
  if (!raw) return null;
  const inner = raw.target ?? raw;
  const showStartAt =
    inner.showStartAt ??
    readJson<{ state?: { show?: { startAt?: string } } }>(
      safeLocal(),
      "matcha:return-plan",
    )?.state?.show?.startAt;
  if (
    typeof inner.performanceId !== "number" ||
    !inner.destination ||
    !showStartAt
  )
    return null;
  const migrated: ReservationTarget = {
    performanceId: inner.performanceId,
    destination: inner.destination,
    showStartAt,
  };
  if (raw.target) writeJson(safeLocal(), TARGET_KEY, migrated);
  return migrated;
}

const getTarget = (): ReservationTarget | null => {
  if (target === undefined) {
    const saved = readSavedTarget();
    const startAt = saved ? new Date(saved.showStartAt).getTime() : NaN;
    target =
      saved && !Number.isNaN(startAt) && Date.now() < startAt + TARGET_TTL_MS
        ? saved
        : null;
  }
  return target;
};

const getReserved = (): ReservedMap => {
  reserved ??= readJson<ReservedMap>(safeLocal(), RESERVED_KEY) ?? {};
  return reserved;
};

const saveReserved = () => {
  const map = getReserved();
  for (const key of Object.keys(map)) {
    if (!map[key].exit && !map[key].risk) delete map[key];
  }
  writeJson(safeLocal(), RESERVED_KEY, Object.keys(map).length ? map : null);
};

const getFailed = (): Set<string> => {
  failed ??= new Set(readJson<string[]>(safeSession(), FAILED_KEY) ?? []);
  return failed;
};

const markFailed = (key: string, gen: number) => {
  // 이전 확정 때 보낸 요청의 실패는 지금 계획에 적용하지 않아요
  if (gen !== generation) return;
  getFailed().add(key);
  writeJson(safeSession(), FAILED_KEY, [...getFailed()]);
};

// 확정한 귀가 계획을 넘겨요. 다음 동기화 때 예약해요
export function setReservationTarget(next: ReservationTarget | null) {
  target = next;
  writeJson(safeLocal(), TARGET_KEY, next);
  generation += 1;
  // 사용자가 다시 확정했으니 실패했던 예약도 다시 시도해요
  failed = new Set();
  writeJson(safeSession(), FAILED_KEY, null);
}

// 서버가 알려준 퇴장 알림 예정 시각 (없으면 null)
export function getExitScheduledAt(): string | null {
  const current = getTarget();
  if (!current) return null;
  return getReserved()[String(current.performanceId)]?.exitScheduledAt ?? null;
}

const isMissing = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

// 서버는 HTTPS 주소만 받아요. 로컬(http)에서는 보내지 않아요
const clickUrl = (): string | undefined =>
  window.location.protocol === "https:"
    ? `${window.location.origin}/home`
    : undefined;

// 알림 설정과 확정한 귀가 계획에 맞춰 서버 예약을 만들거나 취소해요.
// cancelOnly: 끄는 쪽만 처리해요. 푸시 등록을 해제하기 전에 불러서, 등록이 남아 있을 때 예약을 먼저 취소해요
export async function reconcileReservations(cancelOnly = false) {
  const installationId = getInstallationId();
  const { exitAlert, riskAlert, timing } = loadAlertSettings();
  const granted = getNotificationState() === "granted";
  const current = getTarget();
  const map = getReserved();
  const currentId = current ? String(current.performanceId) : null;

  // 1) 더 이상 필요 없는 예약 취소: 다른 공연의 예약이거나, 알림을 껐을 때
  // 취소에 실패한 예약은 공연별로 남겨 두고 다음 동기화 때 다시 시도해요
  for (const [id, entry] of Object.entries(map)) {
    const performanceId = Number(id);
    const keep = id === currentId;
    if (entry.exit && !(keep && granted && exitAlert)) {
      try {
        await cancelExitNotification(performanceId, installationId);
        entry.exit = null;
        entry.exitScheduledAt = null;
      } catch (error) {
        if (isMissing(error)) {
          entry.exit = null;
          entry.exitScheduledAt = null;
        } else console.warn("[alert] 퇴장 알림 취소 실패", error);
      }
    }
    if (entry.risk && !(keep && granted && riskAlert)) {
      try {
        await cancelLastTrainRiskNotification(performanceId, installationId);
        entry.risk = null;
      } catch (error) {
        if (isMissing(error)) entry.risk = null;
        else console.warn("[alert] 막차 위험 알림 취소 실패", error);
      }
    }
  }
  saveReserved();
  if (cancelOnly || !current || !granted) return;

  // 2) 예약 만들기
  const gen = generation;
  const { performanceId, destination } = current;
  const entry = (map[currentId!] ??= {
    exit: null,
    risk: null,
    exitScheduledAt: null,
  });

  const exitKey = `${timing}`;
  const exitFailKey = `${performanceId}:exit:${exitKey}`;
  if (exitAlert && entry.exit !== exitKey && !getFailed().has(exitFailKey)) {
    try {
      const result = await reserveExitNotification(performanceId, {
        installation_id: installationId,
        ...(clickUrl() ? { click_url: clickUrl() } : {}),
      });
      entry.exit = exitKey;
      entry.exitScheduledAt = result.scheduled_at ?? null;
    } catch (error) {
      markFailed(exitFailKey, gen);
      console.warn("[alert] 퇴장 알림 예약 실패", error);
    }
  }

  // 막차 위험 알림 (목적지가 바뀌면 다시 계산해요)
  const riskKey = `${timing}:${destination.latitude},${destination.longitude}`;
  const riskFailKey = `${performanceId}:risk:${riskKey}`;
  if (riskAlert && entry.risk !== riskKey && !getFailed().has(riskFailKey)) {
    try {
      await reserveLastTrainRiskNotification(performanceId, {
        installation_id: installationId,
        destination,
        ...(clickUrl() ? { click_url: clickUrl() } : {}),
      });
      // scheduled=false(위험 없음)여도 서버 판단이 끝난 거라 같은 조건으로는 다시 묻지 않아요
      entry.risk = riskKey;
    } catch (error) {
      markFailed(riskFailKey, gen);
      console.warn("[alert] 막차 위험 알림 예약 실패", error);
    }
  }
  saveReserved();
}
