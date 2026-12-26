/* Firebase Cloud Messaging background handler for StudyFlow.
   Keep this worker on its own narrower scope so it does not replace the PWA worker. */
importScripts("https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCy7Lge77r4tQcVRh8MuHR-YOdR8zT1DSY",
  authDomain: "studyflow-bf0e9.firebaseapp.com",
  projectId: "studyflow-bf0e9",
  storageBucket: "studyflow-bf0e9.firebasestorage.app",
  messagingSenderId: "174720698562",
  appId: "1:174720698562:web:980eb978b2178b6e47935b"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || payload.data?.title || "StudyFlow reminder";
  const options = {
    body: payload.notification?.body || payload.data?.body || "You have a scheduled study activity.",
    icon: "/studyflow-brand.webp",
    badge: "/studyflow-brand.webp",
    data: { url: payload.data?.url || "/" },
    tag: payload.data?.tag || "studyflow-reminder"
  };
  self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
