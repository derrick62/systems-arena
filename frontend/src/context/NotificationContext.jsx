import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import { useSocket } from "./SocketContext";
import api from "../services/api";
import "./NotificationContext.css";

const NotificationContext = createContext(null);

const DEFAULT_NOTIFICATION_PREFERENCES = Object.freeze({
  challenge: true,
  match: true,
  achievement: true,
  practice: true,
  system: true,
  account: true,
});

const NOTIFICATION_LIST_STALE_MS = 60 * 1000;
const UNREAD_COUNT_STALE_MS = 30 * 1000;
const PREFERENCES_STALE_MS = 30 * 60 * 1000;
const BASE_FAILURE_BACKOFF_MS = 10 * 1000;
const MAX_FAILURE_BACKOFF_MS = 2 * 60 * 1000;

const isExpired = (notification) =>
  notification?.expiresAt && new Date(notification.expiresAt).getTime() <= Date.now();

const upsertNotification = (items, notification) => {
  if (!notification || isExpired(notification)) return items;

  const existingIndex = items.findIndex(
    (item) => item.notificationId === notification.notificationId,
  );

  if (existingIndex >= 0) {
    const next = [...items];
    next[existingIndex] = notification;
    return next;
  }

  return [notification, ...items].slice(0, 20);
};

export const NotificationProvider = ({ children }) => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState([]);
  const toastTimersRef = useRef(new Map());
  const [preferences, setPreferences] = useState(null);
  const unreadCountRef = useRef(0);
  const notificationsRef = useRef([]);
  const preferencesRef = useRef(null);
  const cacheRef = useRef({
    notificationsFetchedAt: 0,
    notificationsKey: "",
    unreadFetchedAt: 0,
    preferencesFetchedAt: 0,
    failures: {
      notifications: { count: 0, retryAt: 0 },
      unread: { count: 0, retryAt: 0 },
      preferences: { count: 0, retryAt: 0 },
    },
  });

  const canRequest = useCallback((key) => Date.now() >= cacheRef.current.failures[key].retryAt, []);

  const noteRequestSuccess = useCallback((key) => {
    cacheRef.current.failures[key] = { count: 0, retryAt: 0 };
  }, []);

  const noteRequestFailure = useCallback((key) => {
    const previous = cacheRef.current.failures[key];
    const count = previous.count + 1;
    cacheRef.current.failures[key] = {
      count,
      retryAt: Date.now() + Math.min(BASE_FAILURE_BACKOFF_MS * 2 ** (count - 1), MAX_FAILURE_BACKOFF_MS),
    };
  }, []);

  const dismissToast = useCallback((toastId) => {
    const timer = toastTimersRef.current.get(toastId);
    if (timer) clearTimeout(timer);
    toastTimersRef.current.delete(toastId);
    setToasts((current) => current.filter((item) => item.id !== toastId));
  }, []);

  const showToast = useCallback((input) => {
    if (!input?.title && !input?.message) return null;
    const id = input.id || `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const toast = {
      id,
      type: input.type || "info",
      title: input.title || "Update",
      message: input.message || "",
      actionLabel: input.actionLabel || null,
      onAction: input.onAction || null,
    };
    const duration = Number(input.duration ?? (toast.type === "error" ? 9000 : 5500));

    setToasts((current) => [...current.filter((item) => item.id !== id), toast].slice(-3));
    const existingTimer = toastTimersRef.current.get(id);
    if (existingTimer) clearTimeout(existingTimer);
    if (duration > 0) {
      toastTimersRef.current.set(id, setTimeout(() => dismissToast(id), duration));
    }
    return id;
  }, [dismissToast]);

  useEffect(() => () => {
    toastTimersRef.current.forEach((timer) => clearTimeout(timer));
    toastTimersRef.current.clear();
  }, []);

  useEffect(() => {
    unreadCountRef.current = unreadCount;
  }, [unreadCount]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  const fetchUnreadCount = useCallback(async ({ force = false } = {}) => {
    if (!user) {
      setUnreadCount(0);
      return 0;
    }

    const now = Date.now();
    if (
      !force &&
      cacheRef.current.unreadFetchedAt &&
      now - cacheRef.current.unreadFetchedAt < UNREAD_COUNT_STALE_MS
    ) {
      return unreadCountRef.current;
    }
    if (!force && !canRequest("unread")) return unreadCountRef.current;

    try {
      const response = await api.getDeduped("/api/notifications/unread-count");
      const nextUnreadCount = Number(response.data?.unreadCount || 0);
      setUnreadCount(nextUnreadCount);
      cacheRef.current.unreadFetchedAt = Date.now();
      noteRequestSuccess("unread");
      return nextUnreadCount;
    } catch (error) {
      noteRequestFailure("unread");
      console.error("Failed to load unread notifications:", error.userMessage || error.message);
      return unreadCountRef.current;
    }
  }, [canRequest, noteRequestFailure, noteRequestSuccess, user]);

  const fetchNotifications = useCallback(async (options = {}) => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const params = new URLSearchParams({
      limit: String(options.limit || 20),
      offset: String(options.offset || 0),
    });
    if (options.type) params.set("type", options.type);
    if (options.unreadOnly) params.set("unread", "true");
    const requestKey = params.toString();
    const now = Date.now();
    if (
      !options.force &&
      cacheRef.current.notificationsKey === requestKey &&
      now - cacheRef.current.notificationsFetchedAt < NOTIFICATION_LIST_STALE_MS
    ) {
      return notificationsRef.current;
    }
    if (!options.force && !canRequest("notifications")) return notificationsRef.current;

    setLoading(true);
    try {
      const response = await api.get(`/api/notifications?${params.toString()}`);
      setNotifications(response.data?.data || []);
      setUnreadCount(Number(response.data?.unreadCount || 0));
      cacheRef.current.notificationsFetchedAt = Date.now();
      cacheRef.current.notificationsKey = requestKey;
      cacheRef.current.unreadFetchedAt = Date.now();
      noteRequestSuccess("notifications");
      return response.data?.data || [];
    } catch (error) {
      noteRequestFailure("notifications");
      console.error("Failed to load notifications:", error.userMessage || error.message);
      return notificationsRef.current;
    } finally {
      setLoading(false);
    }
  }, [canRequest, noteRequestFailure, noteRequestSuccess, user]);

  const fetchPreferences = useCallback(async ({ force = false } = {}) => {
    if (!user) {
      setPreferences(null);
      return null;
    }

    const now = Date.now();
    if (
      !force &&
      preferencesRef.current &&
      now - cacheRef.current.preferencesFetchedAt < PREFERENCES_STALE_MS
    ) {
      return preferencesRef.current;
    }
    if (!force && !canRequest("preferences")) return preferencesRef.current;

    try {
      const response = await api.getDeduped("/api/notifications/preferences");
      setPreferences(response.data?.data || {});
      cacheRef.current.preferencesFetchedAt = Date.now();
      noteRequestSuccess("preferences");
      return response.data?.data || {};
    } catch (error) {
      if (error.response?.status === 404) {
        setPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
        cacheRef.current.preferencesFetchedAt = Date.now();
        noteRequestSuccess("preferences");
        return DEFAULT_NOTIFICATION_PREFERENCES;
      }

      noteRequestFailure("preferences");
      console.error("Failed to load notification preferences:", error.userMessage || error.message);
      return preferencesRef.current;
    }
  }, [canRequest, noteRequestFailure, noteRequestSuccess, user]);

  const updatePreferences = useCallback(async (nextPreferences) => {
    const response = await api.put("/api/notifications/preferences", nextPreferences);
    setPreferences(response.data?.data || {});
    cacheRef.current.preferencesFetchedAt = Date.now();
    return response.data?.data || {};
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setPreferences(null);
      cacheRef.current.notificationsFetchedAt = 0;
      cacheRef.current.notificationsKey = "";
      cacheRef.current.unreadFetchedAt = 0;
      cacheRef.current.preferencesFetchedAt = 0;
      return;
    }

    fetchUnreadCount();
    fetchPreferences();
  }, [fetchPreferences, fetchUnreadCount, user]);

  useEffect(() => {
    if (!user) return undefined;

    const handleFocus = () => {
      fetchUnreadCount();
      fetchPreferences();
    };

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [fetchPreferences, fetchUnreadCount, user]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewNotification = ({ notification, unreadCount: nextUnreadCount }) => {
      if (!notification || isExpired(notification)) return;

      setNotifications((current) => upsertNotification(current, notification));
      if (Number.isFinite(Number(nextUnreadCount))) {
        setUnreadCount(Number(nextUnreadCount));
      } else {
        setUnreadCount((count) => count + 1);
      }

      showToast(notification);
    };

    const handleToastNotification = (notification) => {
      if (!notification) return;
      showToast(notification);
    };

    socket.on("notification:new", handleNewNotification);
    socket.on("notification:toast", handleToastNotification);
    return () => {
      socket.off("notification:new", handleNewNotification);
      socket.off("notification:toast", handleToastNotification);
    };
  }, [showToast, socket]);

  const markRead = useCallback(async (notificationId) => {
    const id = Number(notificationId);
    if (!id) return;

    setNotifications((current) =>
      current.map((item) =>
        item.notificationId === id && !item.readAt
          ? { ...item, readAt: new Date().toISOString() }
          : item,
      ),
    );
    setUnreadCount((count) => Math.max(0, count - 1));

    try {
      const response = await api.patch(`/api/notifications/${id}/read`);
      setUnreadCount(Number(response.data?.unreadCount || 0));
    } catch (error) {
      console.error("Failed to mark notification read:", error.userMessage || error.message);
      fetchNotifications();
    }
  }, [fetchNotifications]);

  const markAllRead = useCallback(async () => {
    setNotifications((current) =>
      current.map((item) => ({
        ...item,
        readAt: item.readAt || new Date().toISOString(),
      })),
    );
    setUnreadCount(0);

    try {
      await api.patch("/api/notifications/read-all");
    } catch (error) {
      console.error("Failed to mark all notifications read:", error.userMessage || error.message);
      fetchNotifications();
    }
  }, [fetchNotifications]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      preferences,
      fetchNotifications,
      fetchUnreadCount,
      fetchPreferences,
      markRead,
      markAllRead,
      updatePreferences,
      showToast,
      dismissToast,
    }),
    [
      fetchNotifications,
      fetchUnreadCount,
      fetchPreferences,
      loading,
      markAllRead,
      markRead,
      notifications,
      preferences,
      unreadCount,
      updatePreferences,
      showToast,
      dismissToast,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <div className="notification-toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div
            className={`notification-toast notification-toast-${toast.type}`}
            key={toast.id}
            role={toast.type === "error" ? "alert" : "status"}
          >
            <strong>{toast.title}</strong>
            {toast.message && <span>{toast.message}</span>}
            {toast.actionLabel && toast.onAction && (
              <button
                className="notification-toast-action"
                type="button"
                onClick={() => {
                  toast.onAction();
                  dismissToast(toast.id);
                }}
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              className="notification-toast-dismiss"
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              Close
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within NotificationProvider.");
  }
  return context;
};

export default NotificationContext;
