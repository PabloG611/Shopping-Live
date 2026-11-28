import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // La API de bk-shop corre en 127.0.0.1:8000. El proxy evita CORS en desarrollo.
    proxy: { "/api-shop": "http://127.0.0.1:8000" },
  },
  build: {
    rollupOptions: {
      input: {
        vitrina: fileURLToPath(new URL("./index.html", import.meta.url)),
      },
    },
  },
});
