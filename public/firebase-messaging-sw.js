// 푸시 알림을 받아 화면에 보여주는 서비스 워커예요.
// FCM이 보내는 { notification: { title, body }, data: { url } } 형식을 읽어요.

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const notification = payload.notification || {};
  const data = payload.data || {};

  const title = notification.title || data.title || "MATCHA";
  const options = {
    body: notification.body || data.body || "",
    icon: notification.icon || "/favicon.svg",
    data: { url: data.url || "/home" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// 알림을 누르면 열려 있는 앱 창으로 가고, 없으면 새로 열어요
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/home";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ("focus" in client) {
            client.navigate(url).catch(() => {});
            return client.focus();
          }
        }
        return self.clients.openWindow(url);
      }),
  );
});
