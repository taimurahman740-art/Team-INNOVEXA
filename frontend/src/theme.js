// Light / Dark / Auto appearance. The choice is saved on this device.
// The page carries the result as <html data-theme="light|dark">; index.css styles dark mode from it.
// index.html runs the same steps before the app loads, so the page never flashes the wrong colours.
export const THEME_KEY = "innovexa-theme";
export const THEMES = ["auto", "light", "dark"];
const DARK_QUERY = "(prefers-color-scheme: dark)";

export function initialTheme() {
  try { const t = localStorage.getItem(THEME_KEY); if (THEMES.includes(t)) return t; } catch { /* storage unavailable */ }
  return "auto";
}

function systemDark() { return !!window.matchMedia?.(DARK_QUERY).matches; }

export function resolveTheme(choice) {
  return choice === "dark" || (choice === "auto" && systemDark()) ? "dark" : "light";
}

function paint(choice) {
  const theme = resolveTheme(choice), root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  // Phone status bar colour
  let meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
  meta.content = theme === "dark" ? "#0B1020" : "#F5F6FA";
}

// Applies a choice and keeps following the phone or computer while it is "auto". Returns a stop function.
export function applyTheme(choice) {
  try { localStorage.setItem(THEME_KEY, choice); } catch { /* storage unavailable */ }
  paint(choice);
  if (choice !== "auto") return () => {};
  const m = window.matchMedia?.(DARK_QUERY);
  if (!m) return () => {};
  const onChange = () => paint("auto");
  m.addEventListener?.("change", onChange);
  return () => m.removeEventListener?.("change", onChange);
}
