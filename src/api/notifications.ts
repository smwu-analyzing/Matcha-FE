import { apiClient } from "./client";
import type {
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
  );
  return data;
}

// DELETE /push-installations/{installation_id} - 등록 해제 (이미 없으면 404)
export async function unregisterPushInstallation(
  installationId: string,
): Promise<void> {
  await apiClient.delete(`/push-installations/${installationId}`);
}
