const processEnv = process.env || {};

const mode = processEnv.NODE_ENV || "development";

export const appEnv = {
  nodeEnv: mode,
  publicUrl: processEnv.VITE_PUBLIC_URL || processEnv.PUBLIC_URL || "",
  apiUrl:
    processEnv.VITE_API_URL ||
    processEnv.REACT_APP_API_URL ||
    "http://localhost:5000",
  socketUrl:
    processEnv.VITE_SOCKET_URL ||
    processEnv.REACT_APP_SOCKET_URL ||
    "http://localhost:5000",
  idleLogoutMinutes: Number(
    processEnv.VITE_IDLE_LOGOUT_MINUTES ||
      processEnv.REACT_APP_IDLE_LOGOUT_MINUTES ||
      180,
  ),
  idleWarningSeconds: Number(
    processEnv.VITE_IDLE_WARNING_SECONDS ||
      processEnv.REACT_APP_IDLE_WARNING_SECONDS ||
      120,
  ),
  isDevelopment: mode === "development",
};
