// "Me too": a student who sees the same open problem adds one to it instead of filing a new report.
// The device id is random and anonymous; the server stores it only as a hash, so each phone counts once.
const DEVICE_KEY = "innovexa-device";
const JOINED_KEY = "innovexa-me-too";

function read(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

export function deviceId() {
  let id = read(DEVICE_KEY, "");
  if (!id) {
    id = (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
    write(DEVICE_KEY, id);
  }
  return id;
}

export const joinedIds = () => new Set(read(JOINED_KEY, []));
export function rememberJoined(issueId) { write(JOINED_KEY, [...joinedIds(), issueId].slice(-300)); }

/** A short tap on the phone, where supported. */
export function buzz(pattern = 12) {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}
