import { apiClient } from "./client";

// 서버가 잠들어 있다가 깨어날 때 오래 걸릴 수 있어서 알림 요청은 넉넉하게 기다려요
const NOTIFICATION_TIMEOUT = 30_000;
import type {
  ExitNotificationBody,
  LastTrainRiskNotificationBody,
  NotificationReservation,
  NotificationPreferences,
  NotificationPreferencesBody,
  PushInstallation,
} from "./types";

// PUT /notification-preferences/{installation_id} - 알림 설정 저장 (전체 값 갱신)
export async function saveNotificationPreferences(
  installationId: string,
  body: NotificationPreferencesBody,
): Promise<NotificationPreferences> {
  const { data } = await apiClient.put<NotificationPreferences>(
    `/notification-preferences/${installationId}`,
    body,
    { timeout: NOTIFICATION_TIMEOUT },
  );
  return data;
}

// PUT /push-installations/{installation_id} - 이 브라우저와 Firebase Installation ID 연결
export async function registerPushInstallation(
  installationId: string,
  fid: string,
): Promise<PushInstallation> {
  const { data } = await apiClient.put<PushInstallation>(
    `/push-installations/${installationId}`,
    { fid },
    { timeout: NOTIFICATION_TIMEOUT },
  );
  return data;
}

// DELETE /push-installations/{installation_id} - 등록 해제 (이미 없으면 404)
export async function unregisterPushInstallation(
  installationId: string,
): Promise<void> {
  await apiClient.delete(`/push-installations/${installationId}`, {
    timeout: NOTIFICATION_TIMEOUT,
  });
}

// GET /notification-preferences/{installation_id} - 저장된 알림 설정 (없으면 404)
export async function fetchNotificationPreferences(
  installationId: string,
): Promise<NotificationPreferences> {
  const { data } = await apiClient.get<NotificationPreferences>(
    `/notification-preferences/${installationId}`,
    { timeout: NOTIFICATION_TIMEOUT },
  );
  return data;
}

// GET /push-installations/{installation_id} - FCM 등록 상태 (없으면 404)
export async function fetchPushInstallation(
  installationId: string,
): Promise<PushInstallation> {
  const { data } = await apiClient.get<PushInstallation>(
    `/push-installations/${installationId}`,
    { timeout: NOTIFICATION_TIMEOUT },
  );
  return data;
}

// POST /performances/{id}/notifications/exit - 퇴장 시각 알림 예약 (다시 부르면 갱신)
export async function reserveExitNotification(
  performanceId: number,
  body: ExitNotificationBody,
): Promise<NotificationReservation> {
  const { data } = await apiClient.post<NotificationReservation>(
    `/performances/${performanceId}/notifications/exit`,
    body,
    { timeout: NOTIFICATION_TIMEOUT },
  );
  return data;
}

// POST /performances/{id}/notifications/last-train-risk - 막차 위험 알림 예약
// 서버가 ODsay로 위험을 계산해서 오래 걸릴 수 있고, 위험이 없으면 scheduled=false로 와요
export async function reserveLastTrainRiskNotification(
  performanceId: number,
  body: LastTrainRiskNotificationBody,
): Promise<NotificationReservation> {
  const { data } = await apiClient.post<NotificationReservation>(
    `/performances/${performanceId}/notifications/last-train-risk`,
    body,
    { timeout: 60_000 },
  );
  return data;
}

// DELETE .../notifications/exit/{installation_id} - 퇴장 알림 예약 취소 (없으면 404)
export async function cancelExitNotification(
  performanceId: number,
  installationId: string,
): Promise<void> {
  await apiClient.delete(
    `/performances/${performanceId}/notifications/exit/${installationId}`,
    { timeout: NOTIFICATION_TIMEOUT },
  );
}

// DELETE .../notifications/last-train-risk/{installation_id} - 막차 위험 알림 예약 취소
export async function cancelLastTrainRiskNotification(
  performanceId: number,
  installationId: string,
): Promise<void> {
  await apiClient.delete(
    `/performances/${performanceId}/notifications/last-train-risk/${installationId}`,
    { timeout: NOTIFICATION_TIMEOUT },
  );
}
