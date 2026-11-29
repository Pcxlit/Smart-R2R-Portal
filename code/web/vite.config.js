import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, /api and /health are forwarded to the FastAPI backend.
const backend = process.env.VITE_BACKEND_URL || "http://localhost:8001";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": backend,
      "/health": backend,
    },
  },
});
