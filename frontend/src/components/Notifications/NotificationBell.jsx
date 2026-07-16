import React, { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Circle, Megaphone, Medal, Shield, Trophy } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../context/NotificationContext";
import "./NotificationBell.css";

const typeIcon = {
  match_result: Trophy,
  achievement_unlocked: Medal,
  concept_completed: Medal,
  system_announcement: Megaphone,
  account_updated: Shield,
};

const formatRelativeTime = (value) => {
  const timestamp = value ? new Date(value).getTime() : 0;
  if (!timestamp) return "";

  const seconds = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
};

const NotificationBell = () => {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    fetchNotifications,
    markRead,
    markAllRead,
  } = useNotifications();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (wrapRef.current?.contains(event.target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const toggleOpen = () => {
    setOpen((next) => {
      const willOpen = !next;
      if (willOpen) fetchNotifications({ limit: 20 });
      return willOpen;
    });
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.readAt) {
      await markRead(notification.notificationId);
    }
    setOpen(false);
    if (notification.actionUrl) {
      navigate(notification.actionUrl);
    }
  };

  return (
    <div className="notification-bell-wrap" ref={wrapRef}>
      <button
        className="notification-bell-trigger"
        type="button"
        onClick={toggleOpen}
        aria-label="Open notifications"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Notifications"
      >
        <Bell size={17} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section className="notification-panel" aria-label="Notifications" aria-busy={loading}>
          <div className="notification-panel-header">
            <div>
              <strong>Notifications</strong>
              <span>{unreadCount} unread</span>
            </div>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unreadCount === 0}
              title="Mark all as read"
            >
              <CheckCheck size={15} aria-hidden="true" />
              Read all
            </button>
          </div>

          <div className={`notification-list ${loading ? "is-loading" : ""}`}>
            {loading && notifications.length === 0 ? (
              <div className="notification-empty">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="notification-empty">No notifications yet.</div>
            ) : (
              notifications.map((notification) => {
                const Icon = typeIcon[notification.type] || Circle;
                const unread = !notification.readAt;

                return (
                  <button
                    key={notification.notificationId}
                    type="button"
                    className={`notification-item ${unread ? "is-unread" : ""}`}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    <span className="notification-item-icon">
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <span className="notification-item-body">
                      <strong>{notification.title}</strong>
                      {notification.message && <small>{notification.message}</small>}
                    </span>
                    <span className="notification-item-time">
                      {formatRelativeTime(notification.createdAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <button
            type="button"
            className="notification-view-all"
            onClick={() => {
              setOpen(false);
              navigate("/notifications");
            }}
          >
            View all notifications
          </button>
        </section>
      )}
    </div>
  );
};

export default NotificationBell;
