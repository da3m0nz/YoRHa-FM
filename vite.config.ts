import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import pkg from "./package.json" with { type: "json" };

const host = process.env.TAURI_DEV_HOST;

// https://v2.tauri.app/start/frontend/vite/
// `--mode plugin` builds YoRHa FM to run inside Yorify (see src/embed.ts and scripts/plugin-pack.sh).
export default defineConfig(({ mode }) => ({
  base: mode === "plugin" ? "./" : "/",
  plugins: [react(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_YEAR__: JSON.stringify(String(new Date().getFullYear())),
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    target: "es2021",
    chunkSizeWarningLimit: 1000,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    outDir: mode === "plugin" ? "dist-plugin" : "dist",
  },
}));
