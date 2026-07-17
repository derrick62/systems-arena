/**
 * api.js - Centralized API Service
 * --------------------------------
 * Creates and configures an Axios instance for all backend communication.
 *
 * Features:
 *   - Automatic JWT token attachment
 *   - Request retry on network failure (1 retry)
 *   - Request deduplication (prevents double submissions)
 *   - Consistent error formatting
 *   - Debug logging in development
 *
 * @module services/api
 */

import axios from "axios";
import { appEnv } from "../config/env";
import { getErrorMessage } from "../utils/errorHandling";
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "./authTokenStore";

// ==============================
// Configuration
// ==============================

/**
 * Base URL for all API requests.
 * In production, this should be set via environment variable.
 *
 * @constant {string}
 */
const API_BASE_URL = appEnv.apiUrl;

/**
 * Maximum number of automatic retries for failed requests.
 * Only retries on network errors, not server errors (4xx/5xx).
 *
 * @constant {number}
 */
const MAX_RETRIES = 1;

/**
 * Request timeout in milliseconds.
 * Requests exceeding this will be aborted.
 *
 * @constant {number}
 */
const REQUEST_TIMEOUT = 30000;

// ==============================
// Tracking for Request Deduplication
// ==============================

/**
 * Set of pending request keys to prevent duplicate submissions.
 * Particularly important for incident action endpoints.
 *
 * @constant {Set<string>}
 */
const pendingRequests = new Set();
const pendingGetRequests = new Map();
const rateLimitCooldowns = new Map();
const LOGIN_DISABLED_MESSAGE_KEY = "loginMessage";
const LEGAL_ACCEPTANCE_KEY = "legalAcceptanceRequired";
const LEGAL_RETURN_PATH_KEY = "legalAcceptanceReturnPath";
let refreshPromise = null;

const getRouteFamily = (url = "") => {
  if (url.startsWith("/api/auth")) return "/api/auth";
  if (url.startsWith("/api/execution")) return "/api/execution";
  if (url.startsWith("/api/submissions")) return "/api/submissions";
  if (url.startsWith("/api/practice/submit")) return "/api/practice/submit";
  return "/api";
};

const getRetryAfterSeconds = (error) => {
  const headers = error.response?.headers || {};
  const retryAfter = headers["retry-after"];
  if (retryAfter) {
    const numeric = Number(retryAfter);
    if (Number.isFinite(numeric)) return Math.max(1, numeric);

    const dateMs = Date.parse(retryAfter);
    if (!Number.isNaN(dateMs)) {
      return Math.max(1, Math.ceil((dateMs - Date.now()) / 1000));
    }
  }

  const reset = Number(headers["ratelimit-reset"]);
  if (Number.isFinite(reset) && reset > 0) return Math.ceil(reset);

  const bodyRetry = Number(error.response?.data?.retryAfterSeconds);
  if (Number.isFinite(bodyRetry) && bodyRetry > 0) return Math.ceil(bodyRetry);

  return 10;
};

const clearAuthAndRedirect = (message) => {
  clearAccessToken();
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  if (message) sessionStorage.setItem(LOGIN_DISABLED_MESSAGE_KEY, message);

  if (!redirectingToLogin.has(true)) {
    redirectingToLogin.add(true);
    setTimeout(() => {
      window.location.href = "/login";
    }, 100);
  }
};

const isAuthLifecycleRoute = (url = "") =>
  url.includes("/api/auth/login") ||
  url.includes("/api/auth/register") ||
  url.includes("/api/auth/refresh") ||
  url.includes("/api/auth/logout");

export const refreshAccessSession = async () => {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(
        `${API_BASE_URL}/api/auth/refresh`,
        {},
        {
          headers: { "Content-Type": "application/json" },
          withCredentials: true,
          timeout: REQUEST_TIMEOUT,
        },
      )
      .then((response) => {
        const { token, user } = response.data || {};
        if (!token || !user) {
          throw new Error("Invalid refresh response");
        }

        setAccessToken(token);
        localStorage.setItem("user", JSON.stringify(user));
        window.dispatchEvent(
          new CustomEvent("auth:refreshed", { detail: { token, user } }),
        );
        return { token, user };
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

export const refreshAccessToken = async () =>
  (await refreshAccessSession()).token;

/**
 * Generate a unique key for a request based on method + URL + body.
 * Used to detect duplicate requests.
 *
 * @param {Object} config - Axios request config
 * @returns {string} Unique request key
 */
const getRequestKey = (config) => {
  const body = config.data ? JSON.stringify(config.data) : "";
  return `${config.method}:${config.url}:${body}`;
};

const stableStringify = (value) => {
  if (!value || typeof value !== "object") return "";
  return JSON.stringify(
    Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = value[key];
        return acc;
      }, {}),
  );
};

const getDedupedRequestKey = (url, config = {}) =>
  `get:${url}:${stableStringify(config.params)}`;

const getLoggableRequestData = (data) => {
  if (!data) return null;

  let logData = data;
  if (typeof data === "string") {
    try {
      logData = JSON.parse(data);
    } catch (error) {
      return "[serialized request body]";
    }
  }

  if (!logData || typeof logData !== "object" || Array.isArray(logData)) {
    return logData;
  }

  return Object.fromEntries(
    Object.entries(logData).map(([key, value]) => {
      const normalizedKey = key.toLowerCase();
      const isSensitive = ["password", "token", "secret"].some((fragment) =>
        normalizedKey.includes(fragment),
      );
      return [key, isSensitive ? "***" : value];
    }),
  );
};

// ==============================
// Create Axios Instance
// ==============================

/**
 * Set to track if we're already redirecting to login.
 * Prevents multiple simultaneous redirects on token expiration.
 *
 * @constant {Set<boolean>}
 */
const redirectingToLogin = new Set();

/**
 * Pre-configured Axios instance for all API calls.
 *
 * @constant {AxiosInstance}
 */
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  timeout: REQUEST_TIMEOUT,
});

// ==============================
// Request Interceptor
// ==============================

api.interceptors.request.use(
  (config) => {
    // --------------------------------------------------
    // Access tokens live only in memory. Session persistence uses the
    // rotating HttpOnly refresh cookie.
    // --------------------------------------------------
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const routeFamily = getRouteFamily(config.url || "");
    const cooldownUntil = rateLimitCooldowns.get(routeFamily);
    if (cooldownUntil && cooldownUntil > Date.now()) {
      const secondsLeft = Math.ceil((cooldownUntil - Date.now()) / 1000);
      const cooldownError = new Error(
        `Too many requests. Please wait ${secondsLeft}s before trying again.`,
      );
      cooldownError.userMessage = cooldownError.message;
      cooldownError.isRateLimitedCooldown = true;
      return Promise.reject(cooldownError);
    }

    // --------------------------------------------------
    // Prevent duplicate requests
    // --------------------------------------------------
    const requestKey = getRequestKey(config);

    // Only check POST/PUT/DELETE requests (not GET)
    if (config.method !== "get" && pendingRequests.has(requestKey)) {
      console.warn(
        `⚠️  Duplicate request blocked: ${config.method.toUpperCase()} ${config.url}`,
      );
      // Cancel this request since one is already in flight
      const controller = new AbortController();
      config.signal = controller.signal;
      controller.abort();
      const duplicateError = new Error("Duplicate request");
      duplicateError.userMessage = "That action is already in progress. Please wait a moment.";
      return Promise.reject(duplicateError);
    }

    // Track this request as pending
    if (config.method !== "get") {
      pendingRequests.add(requestKey);
      // Store key for removal after response
      config._requestKey = requestKey;
    }

    // --------------------------------------------------
    // Debug logging (development only)
    // --------------------------------------------------
    if (appEnv.isDevelopment) {
      const fullUrl = `${config.baseURL}${config.url}`;
      console.log(`🚀 ${config.method.toUpperCase()} ${fullUrl}`);

      if (config.data) {
        const logData = getLoggableRequestData(config.data);
        console.log("📦 Data:", logData);
      }
    }

    return config;
  },
  (error) => {
    console.error("❌ Request Error:", error.message);
    return Promise.reject(error);
  },
);

// ==============================
// Response Interceptor
// ==============================

api.interceptors.response.use(
  (response) => {
    // --------------------------------------------------
    // Clean up pending request tracking
    // --------------------------------------------------
    if (response.config._requestKey) {
      pendingRequests.delete(response.config._requestKey);
    }

    // --------------------------------------------------
    // Debug logging
    // --------------------------------------------------
    if (appEnv.isDevelopment) {
      console.log(`✅ ${response.status} ${response.config.url}`);
    }

    return response;
  },
  async (error) => {
    // --------------------------------------------------
    // Clean up pending request tracking
    // --------------------------------------------------
    if (error.config?._requestKey) {
      pendingRequests.delete(error.config._requestKey);
    }

    // --------------------------------------------------
    // Retry logic for network errors (not server errors)
    // --------------------------------------------------
    if (
      !error.response && // No response = network error
      error.config && // Config exists
      error.config.method === "get" && // Only retry idempotent reads
      !error.config._retryCount && // Haven't retried yet
      error.config._retryCount !== MAX_RETRIES
    ) {
      error.config._retryCount = (error.config._retryCount || 0) + 1;

      console.warn(
        `🔄 Retrying request (${error.config._retryCount}/${MAX_RETRIES}): ` +
          `${error.config.method?.toUpperCase()} ${error.config.url}`,
      );

      // Wait briefly before retrying
      await new Promise((resolve) =>
        setTimeout(resolve, 1000 * error.config._retryCount),
      );

      return api(error.config);
    }

    // --------------------------------------------------
    // Format error for consistent handling
    // --------------------------------------------------
    if (!error.response) {
      // Network error - backend unreachable
      console.error("❌ Network Error: Backend unreachable");
      console.error("📡 URL:", `${API_BASE_URL}${error.config?.url || ""}`);
      error.userMessage =
        "Cannot connect to the server. Please check your connection.";
    } else if (
      error.response.status === 428 &&
      error.response.data?.error === "LEGAL_REACCEPTANCE_REQUIRED"
    ) {
      const missingDocuments = error.response.data?.missingDocuments || [];
      sessionStorage.setItem(
        LEGAL_ACCEPTANCE_KEY,
        JSON.stringify(missingDocuments),
      );
      if (window.location.pathname !== "/legal") {
        sessionStorage.setItem(
          LEGAL_RETURN_PATH_KEY,
          `${window.location.pathname}${window.location.search}${window.location.hash}`,
        );
        window.location.href = "/legal?acceptanceRequired=true";
      }
      error.userMessage =
        error.response.data?.message ||
        "Please review and accept the current legal policies to continue.";
      return Promise.reject(error);
    } else if (
      error.response.status === 403 &&
      error.response.data?.error === "ACCOUNT_DISABLED"
    ) {
      const message =
        error.response.data?.message ||
        "Your account has been disabled. Please contact support.";
      clearAuthAndRedirect(message);
      error.userMessage = message;
      return Promise.reject(error);
    } else if (
      error.response.status === 401 &&
      ["ADMIN_STEP_UP_REQUIRED", "ADMIN_STEP_UP_INVALID"].includes(
        error.response.data?.error,
      )
    ) {
      return Promise.reject(error);
    } else if (
      error.response.status === 401 &&
      error.response.data?.error === "AUTH_VERSION_STALE"
    ) {
      const message =
        error.response.data?.message ||
        "Your account permissions changed. Please log in again.";
      clearAuthAndRedirect(message);
      error.userMessage = message;
      return Promise.reject(error);
    } else if (
      error.response.status === 401 &&
      !error.config?._refreshRetried &&
      !isAuthLifecycleRoute(error.config?.url || "") &&
      getAccessToken()
    ) {
      try {
        const nextToken = await refreshAccessToken();
        error.config._refreshRetried = true;
        error.config.headers = error.config.headers || {};
        error.config.headers.Authorization = `Bearer ${nextToken}`;
        return api(error.config);
      } catch (refreshError) {
        const message = getErrorMessage(
          refreshError,
          "Your session has expired. Please log in again.",
        );
        clearAuthAndRedirect(message);
        error.userMessage = message;
        return Promise.reject(error);
      }
    } else if (
      error.response.status === 401 &&
      error.config?.url?.includes("/api/auth/refresh")
    ) {
      // A silent refresh is also used to detect anonymous startup. Let the
      // auth context/route guards decide what to render without forcing every
      // public page to /login.
      error.userMessage = "No active session.";
      return Promise.reject(error);
    } else if (error.response.status === 401) {
      // Authentication error - token expired or invalid
      console.log("🔒 Token expired or invalid - redirecting to login");

      const message =
        error.response.data?.message ||
        "Your session has expired. Please log in again.";
      error.userMessage = message;
      clearAuthAndRedirect(message);

      return Promise.reject(error);
    } else if (error.response.status === 429) {
      // Rate limited
      const retryAfterSeconds = getRetryAfterSeconds(error);
      const routeFamily = getRouteFamily(error.config?.url || "");
      rateLimitCooldowns.set(routeFamily, Date.now() + retryAfterSeconds * 1000);
      error.userMessage = `Too many requests. Please wait ${retryAfterSeconds}s before trying again.`;
      console.warn("⚠️  Rate limited:", error.config?.url);
    } else if (error.response.status >= 500) {
      // Server error
      const requestId = error.response.data?.requestId;
      error.userMessage = requestId
        ? `A server error occurred. Please try again. Request ID: ${requestId}`
        : "A server error occurred. Please try again.";
      if (appEnv.isDevelopment) {
        console.error("❌ Server Error:", {
          status: error.response.status,
          code: error.response.data?.error,
          requestId,
        });
      }
    }

    return Promise.reject(error);
  },
);

// ==============================
// Health Check Utility
// ==============================

/**
 * Test if the backend server is reachable.
 * Useful for connection status indicators.
 *
 * @returns {Promise<boolean>} True if backend is reachable
 */
export const checkBackendHealth = async () => {
  try {
    const response = await api.get("/");
    return response.data?.success === true;
  } catch (error) {
    return false;
  }
};

export const getDeduped = (url, config = {}) => {
  const key = getDedupedRequestKey(url, config);
  if (pendingGetRequests.has(key)) {
    return pendingGetRequests.get(key);
  }

  const promise = api.get(url, config).finally(() => {
    pendingGetRequests.delete(key);
  });

  pendingGetRequests.set(key, promise);
  return promise;
};

api.getDeduped = getDeduped;

export default api;
