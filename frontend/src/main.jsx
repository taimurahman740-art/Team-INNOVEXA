import React from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.jsx";
import "./index.css";

registerSW({ immediate: true });

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Keep the opening screen (index.html) up for about 2.5 seconds in total, then fade it out.
const SPLASH_MS = 2500;
const splash = document.getElementById("splash");
if (splash) {
  const wait = Math.max(0, SPLASH_MS - (Date.now() - (window.__splashStart || Date.now())));
  setTimeout(() => {
    splash.classList.add("splash-done");
    try { sessionStorage.setItem("innovexa-splash", "1"); } catch { /* storage unavailable */ }
    setTimeout(() => splash.remove(), 500);
  }, wait);
}
