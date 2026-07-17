/**
 * AuthContext.jsx - Authentication State Management
 * -------------------------------------------------
 * Provides global authentication state using React Context API.
 *
 * Features:
 *   - Session persistence via rotating HttpOnly refresh cookie
 *   - Memory-only access tokens and automatic restoration on app load
 *   - Login, register, and logout functions
 *   - Loading state while checking authentication
 *   - Graceful handling of corrupted stored data
 *
 * @module context/AuthContext
 */

import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import api, { refreshAccessSession } from "../services/api";
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "../services/authTokenStore";
import ConfirmModal from "../components/ConfirmModal";
import { appEnv } from "../config/env";

/**
 * Authentication context.
 * Components should use the useAuth hook instead of consuming this directly.
 *
 * @type {React.Context}
 */
const AuthContext = createContext(null);
const IDLE_ACTIVITY_KEY = "systemsArena.lastActivityAt";
const LOGIN_MESSAGE_KEY = "loginMessage";
const IDLE_TIMEOUT_MINUTES = appEnv.idleLogoutMinutes;
const IDLE_WARNING_SECONDS = appEnv.idleWarningSeconds;

const getIdleTimeoutMs = () => Math.max(1, IDLE_TIMEOUT_MINUTES) * 60 * 1000;
const getIdleWarningMs = () => Math.max(5, IDLE_WARNING_SECONDS) * 1000;

const isDefinitiveAuthFailure = (error) => {
  const status = error.response?.status;
  const code = error.response?.data?.error;

  return (
    status === 401 ||
    status === 403 ||
    code === "ACCOUNT_DISABLED" ||
    code === "AUTH_VERSION_STALE"
  );
};

/**
 * AuthProvider wraps the application and provides authentication
 * state and functions to all child components.
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children - Child components
 * @returns {JSX.Element} Context provider with auth state
 */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [slowStartup, setSlowStartup] = useState(false);
  const [idleWarningOpen, setIdleWarningOpen] = useState(false);
  const [idleSecondsRemaining, setIdleSecondsRemaining] = useState(
    Math.max(5, IDLE_WARNING_SECONDS),
  );
  const idleWarningOpenRef = useRef(false);
  const lastActivityWriteRef = useRef(0);
  const authInitializationStartedRef = useRef(false);

  /**
   * Restore authentication from the rotating HttpOnly refresh cookie.
   * Access tokens are intentionally held only in memory.
   */
  const initializeAuth = useCallback(async () => {
    try {
      const storedUser = localStorage.getItem("user");
      localStorage.removeItem("token");

      const parsedUser = storedUser ? JSON.parse(storedUser) : null;

      // Validate that the stored user has required fields
      if (parsedUser && (!parsedUser.user_id || !parsedUser.username)) {
        throw new Error("Invalid stored user data");
      }

      try {
        const refreshed = await refreshAccessSession();
        const response = await api.get("/api/auth/me");
        const latestUser = response.data?.user || refreshed.user || parsedUser;
        localStorage.setItem("user", JSON.stringify(latestUser));
        setUser(latestUser);
        console.log(`✅ Session restored: ${latestUser.username}`);
      } catch (apiError) {
        if (!isDefinitiveAuthFailure(apiError)) {
          console.log("ℹ️  Could not verify session yet:", apiError.message);
          setUser(parsedUser || null);
          setLoading(false);
          return;
        }

        // Token is invalid, expired without a refresh session, or the account
        // is no longer allowed to continue.
        if (apiError.response?.status === 401) {
          console.log(
            parsedUser
              ? "🔒 Stored session is expired or invalid"
              : "ℹ️  No active session",
          );
        } else {
          console.log("🔒 Session rejected:", apiError.message);
        }

        // Clear invalid auth data
        clearAccessToken();
        localStorage.removeItem("user");
        setUser(null);
        // Public routes remain available to anonymous visitors. Protected
        // route guards own navigation to the login page.
        return;
      }
    } catch (error) {
      console.error("❌ Failed to restore session:", error.message);
      // Clear potentially corrupted data
      clearAccessToken();
      localStorage.removeItem("user");
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authInitializationStartedRef.current) return;
    authInitializationStartedRef.current = true;
    initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    if (!loading) {
      setSlowStartup(false);
      return undefined;
    }

    const timerId = window.setTimeout(() => {
      setSlowStartup(true);
    }, 7000);

    return () => window.clearTimeout(timerId);
  }, [loading]);

  useEffect(() => {
    const handleRefreshed = (event) => {
      if (event.detail?.user) {
        setUser(event.detail.user);
      }
    };

    window.addEventListener("auth:refreshed", handleRefreshed);
    return () => window.removeEventListener("auth:refreshed", handleRefreshed);
  }, []);

  /**
   * Log in a user with credentials.
   *
   * @param {Object} credentials - { username?, email?, password }
   * @returns {Promise<Object>} Server response data
   * @throws {Error} If login fails
   */
  const login = useCallback(async (credentials) => {
    // Send login request
    const response = await api.post("/api/auth/login", credentials);
    const { user: userData, token } = response.data;

    if (!userData || !token) {
      throw new Error("Invalid server response - missing user data or token");
    }

    // Update state and persist
    setUser(userData);
    setAccessToken(token);
    localStorage.setItem("user", JSON.stringify(userData));

    console.log(`✅ Login successful: ${userData.username}`);
    return response.data;
  }, []);

  /**
   * Register a new user account.
   *
   * @param {Object} userData - { username, email, password }
   * @returns {Promise<Object>} Server response data
   * @throws {Error} If registration fails
   */
  const register = useCallback(async (userData) => {
    const response = await api.post("/api/auth/register", userData);

    // If the server returned a token (auto-login), store it
    if (response.data.token && response.data.user) {
      setUser(response.data.user);
      setAccessToken(response.data.token);
      localStorage.setItem("user", JSON.stringify(response.data.user));
    }

    return response.data;
  }, []);

  /**
   * Log out the current user.
   * Clears all auth state and redirects to login.
   */
  const logout = useCallback((message) => {
    api.post("/api/auth/logout").catch(() => {});
    setUser(null);
    clearAccessToken();
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    localStorage.removeItem(IDLE_ACTIVITY_KEY);
    if (message) sessionStorage.setItem(LOGIN_MESSAGE_KEY, message);
    console.log("👋 User logged out");
    window.location.href = "/login";
  }, []);

  const markActive = useCallback(() => {
    if (!getAccessToken()) return;
    const now = Date.now();
    if (now - lastActivityWriteRef.current < 15000 && !idleWarningOpenRef.current) {
      return;
    }
    lastActivityWriteRef.current = now;
    localStorage.setItem(IDLE_ACTIVITY_KEY, String(now));
    setIdleWarningOpen(false);
    setIdleSecondsRemaining(Math.max(5, IDLE_WARNING_SECONDS));
  }, []);

  useEffect(() => {
    idleWarningOpenRef.current = idleWarningOpen;
  }, [idleWarningOpen]);

  useEffect(() => {
    if (!user) {
      setIdleWarningOpen(false);
      return undefined;
    }

    if (!localStorage.getItem(IDLE_ACTIVITY_KEY)) {
      localStorage.setItem(IDLE_ACTIVITY_KEY, String(Date.now()));
    }

    const activityEvents = [
      "click",
      "keydown",
      "mousemove",
      "scroll",
      "touchstart",
      "focus",
    ];
    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, markActive, { passive: true });
    });

    const handleStorage = (event) => {
      if (event.key === IDLE_ACTIVITY_KEY && event.newValue) {
        setIdleWarningOpen(false);
        setIdleSecondsRemaining(Math.max(5, IDLE_WARNING_SECONDS));
      }
    };
    window.addEventListener("storage", handleStorage);

    const intervalId = window.setInterval(() => {
      const lastActivity = Number(localStorage.getItem(IDLE_ACTIVITY_KEY));
      if (!Number.isFinite(lastActivity) || lastActivity <= 0) {
        localStorage.setItem(IDLE_ACTIVITY_KEY, String(Date.now()));
        return;
      }

      const idleForMs = Date.now() - lastActivity;
      const logoutAtMs = getIdleTimeoutMs();
      const warningAtMs = Math.max(0, logoutAtMs - getIdleWarningMs());

      if (idleForMs >= logoutAtMs) {
        logout("You were signed out due to inactivity.");
        return;
      }

      if (idleForMs >= warningAtMs) {
        setIdleWarningOpen(true);
        setIdleSecondsRemaining(
          Math.max(1, Math.ceil((logoutAtMs - idleForMs) / 1000)),
        );
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("storage", handleStorage);
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, markActive);
      });
    };
  }, [markActive, logout, user]);

  const updateUser = useCallback((updates = {}) => {
    setUser((current) => {
      if (!current) return current;
      const next = { ...current, ...updates };
      localStorage.setItem("user", JSON.stringify(next));
      return next;
    });
  }, []);

  // Context value
  const value = useMemo(
    () => ({
      user,
      login,
      register,
      logout,
      updateUser,
      loading,
      isAuthenticated: !!user,
    }),
    [loading, login, logout, register, updateUser, user],
  );

  // Show a minimal loading screen while checking authentication
  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-loading-spinner" />
        <p>
          {slowStartup
            ? "Starting the server. This can take a moment after inactivity."
            : "Loading..."}
        </p>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
      <ConfirmModal
        open={idleWarningOpen}
        title="Still there?"
        message={`For your account security, you will be signed out in ${idleSecondsRemaining} seconds unless you continue.`}
        confirmLabel="Stay Signed In"
        cancelLabel="Sign Out"
        variant="primary"
        onConfirm={markActive}
        onCancel={() => logout("You were signed out due to inactivity.")}
      />
    </AuthContext.Provider>
  );
};

/**
 * useAuth hook - Access authentication state from any component.
 *
 * @returns {{ user, login, register, logout, loading, isAuthenticated }}
 * @throws {Error} If used outside of AuthProvider
 */
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within an AuthProvider. " +
        "Wrap your app with <AuthProvider> in App.jsx.",
    );
  }

  return context;
};

export default AuthContext;
