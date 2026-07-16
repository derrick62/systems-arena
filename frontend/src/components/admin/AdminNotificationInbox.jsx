import React, { useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCheck, Circle, Megaphone, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../context/NotificationContext";
import "./AdminNotificationInbox.css";

const adminTypeIcon = {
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

const AdminNotificationInbox = () => {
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

  const adminRelevantNotifications = useMemo(
    () =>
      notifications.filter((notification) =>
        ["system_announcement", "account_updated"].includes(notification.type),
      ),
    [notifications],
  );
  const visibleNotifications =
    adminRelevantNotifications.length > 0
      ? adminRelevantNotifications.slice(0, 6)
      : notifications.slice(0, 6);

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

  const openNotification = async (notification) => {
    if (!notification.readAt) {
      await markRead(notification.notificationId);
    }
    setOpen(false);
    if (notification.actionUrl) {
      navigate(notification.actionUrl);
    }
  };

  const openFiltered = (type) => {
    setOpen(false);
    navigate(type ? `/notifications?type=${type}` : "/notifications");
  };

  return (
    <div className="admin-inbox" ref={wrapRef}>
      <button
        className="admin-inbox-trigger"
        type="button"
        onClick={toggleOpen}
        aria-label="Open admin notifications"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Notifications"
      >
        <Bell size={16} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="admin-inbox-badge">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section className="admin-inbox-panel" aria-label="Admin notifications" aria-busy={loading}>
          <div className="admin-inbox-panel-head">
            <div>
              <strong>Inbox</strong>
              <span>{unreadCount} unread personal notification{unreadCount === 1 ? "" : "s"}</span>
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

          <div className="admin-inbox-filter-row">
            <button type="button" onClick={() => openFiltered("system_announcement")}>
              System
            </button>
            <button type="button" onClick={() => openFiltered("account_updated")}>
              Account
            </button>
            <button type="button" onClick={() => openFiltered("")}>
              All
            </button>
          </div>

          <div className={`admin-inbox-list ${loading ? "is-loading" : ""}`}>
            {loading && visibleNotifications.length === 0 ? (
              <div className="admin-inbox-empty">Loading notifications...</div>
            ) : visibleNotifications.length === 0 ? (
              <div className="admin-inbox-empty">No admin notifications yet.</div>
            ) : (
              visibleNotifications.map((notification) => {
                const Icon = adminTypeIcon[notification.type] || Circle;
                const unread = !notification.readAt;

                return (
                  <button
                    key={notification.notificationId}
                    type="button"
                    className={`admin-inbox-item ${unread ? "is-unread" : ""}`}
                    onClick={() => openNotification(notification)}
                  >
                    <span className="admin-inbox-icon">
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <span className="admin-inbox-copy">
                      <strong>{notification.title}</strong>
                      {notification.message && <small>{notification.message}</small>}
                    </span>
                    <span className="admin-inbox-time">
                      {formatRelativeTime(notification.createdAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            className="admin-inbox-view-all"
            onClick={() => openFiltered("")}
          >
            Open notification center
          </button>
        </section>
      )}
    </div>
  );
};

export default AdminNotificationInbox;
