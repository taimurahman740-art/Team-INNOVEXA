import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // Tapping a notification opens the report it is about (public/sw-notify.js).
      workbox: { importScripts: ["/sw-notify.js"] },
      manifest: {
        id: "/",
        name: "INNOVEXA Smart Campus",
        short_name: "INNOVEXA",
        description: "Smart Campus Facility and Issue Management System",
        theme_color: "#14243A",
        background_color: "#0B1020",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        icons: [
          { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
        ]
      }
    })
  ],
  server: { port: 5173 }
});
