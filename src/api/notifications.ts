import { apiClient } from "./client";

const NOTIFICATION_TIMEOUT = 30_000;
import type {
  NotificationPreferences,
  NotificationPreferencesBody,
  PushInstallation,
} from "./types";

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

export async function unregisterPushInstallation(
  installationId: string,
): Promise<void> {
  await apiClient.delete(`/push-installations/${installationId}`, {
    timeout: NOTIFICATION_TIMEOUT,
  });
}
