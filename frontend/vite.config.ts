import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig(({ command }) => ({
  // In production Django serves the build under its static URL.
  base: command === "build" ? "/static/" : "/",
  plugins: [react(), tailwindcss()],
  test: { environment: "jsdom" },
  server: {
    proxy: {
      // The browser only ever talks to Vite, so cookies and CSRF are same-origin.
      // changeOrigin must stay false: Django compares the Host and Origin headers.
      "/api": { target: process.env.API_TARGET ?? "http://127.0.0.1:8000", changeOrigin: false },
    },
  },
}));
