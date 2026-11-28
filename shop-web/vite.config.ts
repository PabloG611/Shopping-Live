import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // La librería (packages/ui-web) trae su propio React. Forzamos una sola copia:
    // dos copias de React rompen los hooks.
    dedupe: ["react", "react-dom"],
  },
  server: {
    port: 5173,
    // API y tiempo real de bk-shop en desarrollo. Mismo origen => sin CORS.
    proxy: {
      "/api-shop": "http://127.0.0.1:8000",
      "/ws": { target: "ws://127.0.0.1:8000", ws: true },
    },
  },
});
