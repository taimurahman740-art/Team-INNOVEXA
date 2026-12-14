// Added to the app's service worker (vite.config.js, workbox.importScripts).
// Tapping a notification opens the app on the report it is about: an open INNOVEXA window
// is brought to the front and told which report to show; otherwise a new window opens there.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    for (const w of windows) {
      if (new URL(w.url).origin === self.location.origin) {
        w.postMessage({type: "innovexa-open", url});
        return w.focus();
      }
    }
    return self.clients.openWindow(url);
  })());
});
