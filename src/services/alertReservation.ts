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
};

const STORAGE_KEY = "matcha:alert-reservation";

// 서버에 마지막으로 맞춘 예약 상태. 같으면 다시 보내지 않아요 (막차 위험 예약은 ODsay를 써요)
type Reserved = {
  performanceId: number;
  exit: string | null;
  risk: string | null;
};

let target: ReservationTarget | null = null;
let reserved: Reserved | null = null;
let loaded = false;
// 이번 방문에서 실패한 예약. 창 복귀 때마다 같은 요청을 반복하지 않아요 (ODsay 호출 횟수 보호)
const failed = new Set<string>();

const loadReserved = (): Reserved | null => {
  if (loaded) return reserved;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) reserved = JSON.parse(raw) as Reserved;
  } catch {
    // 못 읽으면 처음부터 맞춰요
  }
  return reserved;
};

const saveReserved = (next: Reserved | null) => {
  reserved = next;
  loaded = true;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 저장 실패는 무시해요
  }
};

// 확정한 귀가 계획을 넘겨요. 다음 동기화 때 예약해요
export function setReservationTarget(next: ReservationTarget | null) {
  target = next;
  // 사용자가 다시 확정했으니 실패했던 예약도 다시 시도해요
  failed.clear();
}

const isMissing = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

// 서버는 HTTPS 주소만 받아요. 로컬(http)에서는 보내지 않아요
const clickUrl = (): string | undefined =>
  window.location.protocol === "https:"
    ? `${window.location.origin}/home`
    : undefined;

// 알림 설정과 확정한 귀가 계획에 맞춰 서버 예약을 만들거나 취소해요.
// 알림 권한이 없으면 예약하지 않아요 (푸시 등록이 먼저 끝나 있어야 해서 notificationSync 뒤에 불러요)
export async function reconcileReservations() {
  const previous = loadReserved();
  const installationId = getInstallationId();
  const { exitAlert, riskAlert, timing } = loadAlertSettings();
  const granted = getNotificationState() === "granted";

  // 새로고침하면 확정한 계획(target)은 사라져요. 예약은 서버에 그대로 두고,
  // 사용자가 알림을 끈 경우에만 이전 예약을 취소해요
  if (!target) {
    if (!previous) return;
    const next: Reserved = { ...previous };
    if (previous.exit && !(granted && exitAlert)) {
      try {
        await cancelExitNotification(previous.performanceId, installationId);
        next.exit = null;
      } catch (error) {
        if (isMissing(error)) next.exit = null;
        else console.warn("[alert] 퇴장 알림 취소 실패", error);
      }
    }
    if (previous.risk && !(granted && riskAlert)) {
      try {
        await cancelLastTrainRiskNotification(
          previous.performanceId,
          installationId,
        );
        next.risk = null;
      } catch (error) {
        if (isMissing(error)) next.risk = null;
        else console.warn("[alert] 막차 위험 알림 취소 실패", error);
      }
    }
    saveReserved(next.exit || next.risk ? next : null);
    return;
  }

  // 다른 공연으로 바뀌었으면 이전 공연 예약은 정리해요
  if (previous && previous.performanceId !== target.performanceId) {
    const next: Reserved = { ...previous };
    if (previous.exit) {
      try {
        await cancelExitNotification(previous.performanceId, installationId);
        next.exit = null;
      } catch (error) {
        if (isMissing(error)) next.exit = null;
        else console.warn("[alert] 퇴장 알림 취소 실패", error);
      }
    }
    if (previous.risk) {
      try {
        await cancelLastTrainRiskNotification(
          previous.performanceId,
          installationId,
        );
        next.risk = null;
      } catch (error) {
        if (isMissing(error)) next.risk = null;
        else console.warn("[alert] 막차 위험 알림 취소 실패", error);
      }
    }
    saveReserved(next.exit || next.risk ? next : null);
  }

  const { performanceId, destination } = target;
  const current = loadReserved();
  const base: Reserved =
    current?.performanceId === performanceId
      ? { ...current }
      : { performanceId, exit: null, risk: null };

  // 퇴장 알림
  const wantExit = granted && exitAlert;
  const exitKey = `${timing}`;
  if (wantExit && base.exit !== exitKey && !failed.has(`exit:${exitKey}`)) {
    try {
      await reserveExitNotification(performanceId, {
        installation_id: installationId,
        ...(clickUrl() ? { click_url: clickUrl() } : {}),
      });
      base.exit = exitKey;
    } catch (error) {
      failed.add(`exit:${exitKey}`);
      console.warn("[alert] 퇴장 알림 예약 실패", error);
    }
  } else if (!wantExit && base.exit) {
    try {
      await cancelExitNotification(performanceId, installationId);
      base.exit = null;
    } catch (error) {
      if (isMissing(error)) base.exit = null;
      else console.warn("[alert] 퇴장 알림 취소 실패", error);
    }
  }

  // 막차 위험 알림 (목적지가 바뀌면 다시 계산해요)
  const wantRisk = granted && riskAlert;
  const riskKey = `${timing}:${destination.latitude},${destination.longitude}`;
  if (wantRisk && base.risk !== riskKey && !failed.has(`risk:${riskKey}`)) {
    try {
      await reserveLastTrainRiskNotification(performanceId, {
        installation_id: installationId,
        destination,
        ...(clickUrl() ? { click_url: clickUrl() } : {}),
      });
      // scheduled=false(위험 없음)여도 서버 판단이 끝난 거라 같은 조건으로는 다시 묻지 않아요
      base.risk = riskKey;
    } catch (error) {
      failed.add(`risk:${riskKey}`);
      console.warn("[alert] 막차 위험 알림 예약 실패", error);
    }
  } else if (!wantRisk && base.risk) {
    try {
      await cancelLastTrainRiskNotification(performanceId, installationId);
      base.risk = null;
    } catch (error) {
      if (isMissing(error)) base.risk = null;
      else console.warn("[alert] 막차 위험 알림 취소 실패", error);
    }
  }

  saveReserved(base.exit || base.risk ? base : null);
}
