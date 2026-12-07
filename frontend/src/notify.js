// Phone and desktop notifications: for reporters when their report changes status,
// for staff when a reporter says a resolved report is still broken.
// They come from the app itself while it is open or in the background on this device;
// there is no push server, so a closed app does not receive them.
import {say} from "./i18n.js";

export const notifySupported = () => typeof window !== "undefined" && "Notification" in window;
export const notifyState = () => (notifySupported() ? Notification.permission : "unsupported");

export async function enableNotify() {
  if (!notifySupported()) return "unsupported";
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

// `detail` (a report number and title) is added after the translated text, untranslated.
export async function notify(body, tag, detail) {
  if (notifyState() !== "granted") return;
  const options = {body: say(body) + (detail ? `\n${detail}` : ""), tag, icon: "/pwa-192x192.png", badge: "/pwa-192x192.png"};
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg?.showNotification) { await reg.showNotification("INNOVEXA", options); return; }
  } catch { /* no service worker here: show it directly below */ }
  try { new Notification("INNOVEXA", options); } catch { /* notifications are a convenience; the bell still shows the update */ }
}
