import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, "");
  const clientEnv = {
    NODE_ENV: mode,
    PUBLIC_URL: env.PUBLIC_URL || "",
    VITE_PUBLIC_URL: env.VITE_PUBLIC_URL || "",
    REACT_APP_API_URL: env.REACT_APP_API_URL || "",
    REACT_APP_SOCKET_URL: env.REACT_APP_SOCKET_URL || "",
    REACT_APP_IDLE_LOGOUT_MINUTES: env.REACT_APP_IDLE_LOGOUT_MINUTES || "",
    REACT_APP_IDLE_WARNING_SECONDS: env.REACT_APP_IDLE_WARNING_SECONDS || "",
    VITE_API_URL: env.VITE_API_URL || "",
    VITE_SOCKET_URL: env.VITE_SOCKET_URL || "",
    VITE_IDLE_LOGOUT_MINUTES: env.VITE_IDLE_LOGOUT_MINUTES || "",
    VITE_IDLE_WARNING_SECONDS: env.VITE_IDLE_WARNING_SECONDS || "",
  };

  return {
    root: projectRoot,
    envDir: projectRoot,
    plugins: [react()],
    publicDir: path.join(projectRoot, "public"),
    define: {
      "process.env": JSON.stringify(clientEnv),
    },
    server: {
      port: 3000,
      host: "localhost",
      proxy: {
        "/api": {
          target: "http://localhost:5000",
          changeOrigin: true,
        },
        "/socket.io": {
          target: "http://localhost:5000",
          ws: true,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: path.join(projectRoot, "build"),
      emptyOutDir: true,
      sourcemap: false,
      chunkSizeWarningLimit: 1000,
    },
  };
});
