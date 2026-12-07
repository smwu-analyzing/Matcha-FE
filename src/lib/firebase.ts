// Firebase는 알림을 허용한 사용자만 쓰니까 필요할 때 불러와요 (처음 번들을 가볍게 유지)

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const VAPID_KEY: string | undefined = import.meta.env.VITE_FIREBASE_VAPID_KEY;

const SERVICE_WORKER_URL = "/firebase-messaging-sw.js";

export function isFirebaseConfigured(): boolean {
  return Object.values(config).every(Boolean) && Boolean(VAPID_KEY);
}

// 푸시를 받을 준비를 하고 이 브라우저의 Firebase Installation ID(FID)를 돌려줘요.
// 환경변수가 없거나 브라우저가 푸시를 지원하지 않으면 null이에요.
export async function preparePush(): Promise<string | null> {
  if (!isFirebaseConfigured()) return null;
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  const [{ getApps, initializeApp }, { getId, getInstallations }, messaging] =
    await Promise.all([
      import("firebase/app"),
      import("firebase/installations"),
      import("firebase/messaging"),
    ]);
  if (!(await messaging.isSupported())) return null;

  const app = getApps()[0] ?? initializeApp(config);
  const registration =
    await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  await navigator.serviceWorker.ready;

  // 푸시 구독을 만들어 두어야 서버가 이 브라우저로 보낼 수 있어요
  await messaging.getToken(messaging.getMessaging(app), {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  return await getId(getInstallations(app));
}
