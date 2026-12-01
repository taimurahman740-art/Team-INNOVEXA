// Phone and desktop notifications when one of your reports changes status.
// They come from the app itself while it is open or in the background on this device;
// there is no push server, so a closed app does not receive them.
import {say} from "./i18n.js";

export const notifySupported = () => typeof window !== "undefined" && "Notification" in window;
export const notifyState = () => (notifySupported() ? Notification.permission : "unsupported");

export async function enableNotify() {
  if (!notifySupported()) return "unsupported";
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

export async function notify(body, tag) {
  if (notifyState() !== "granted") return;
  const options = {body: say(body), tag, icon: "/pwa-192x192.png", badge: "/pwa-192x192.png"};
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg?.showNotification) { await reg.showNotification("INNOVEXA", options); return; }
    new Notification("INNOVEXA", options);
  } catch { /* notifications are a convenience; the bell still shows the update */ }
}
