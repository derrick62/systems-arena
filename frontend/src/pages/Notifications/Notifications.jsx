import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  Circle,
  Filter,
  Flag,
  LockKeyhole,
  Medal,
  RefreshCw,
  Save,
  Settings,
  Trophy,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Header from "../../components/Header/Header";
import { useNotifications } from "../../context/NotificationContext";
import "./Notifications.css";

const TYPES = [
  ["", "All"],
  ["match_result", "Results"],
  ["achievement_unlocked", "Achievements"],
  ["concept_completed", "Practice"],
  ["system_announcement", "System"],
  ["account_updated", "Account"],
];

const PREFERENCES = [
  ["challenge", "Challenges", "Challenge invites and responses."],
  ["match", "Matches", "Match starts, results, and arena outcomes."],
  ["achievement", "Achievements", "Achievement unlocks and milestones."],
  ["practice", "Practice", "Concept completion and learning progress."],
  ["system", "System", "In-app announcements from operators."],
  ["account", "Account", "Security and account status notices."],
];

const formatDate = (value) => (value ? new Date(value).toLocaleString() : "");

const formatSectionDate = (value) => {
  if (!value) return "Earlier";

  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (left, right) =>
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate();

  if (isSameDay(date, today)) return "Today";
  if (isSameDay(date, yesterday)) return "Yesterday";
  return "Earlier";
};

const VIEW_OPTIONS = [
  ["all", "All"],
  ["unread", "Unread"],
  ["action", "Action required"],
  ["history", "History"],
];

const TYPE_META = {
  match_result: { label: "Result", icon: Trophy, priority: "normal" },
  achievement_unlocked: { label: "Achievement", icon: Medal, priority: "normal" },
  concept_completed: { label: "Practice", icon: CheckCheck, priority: "normal" },
  system_announcement: { label: "System", icon: Flag, priority: "high" },
  account_updated: { label: "Account", icon: LockKeyhole, priority: "high" },
};

const getNotificationMeta = (notification) =>
  TYPE_META[notification?.type] || { label: "Update", icon: Circle, priority: "normal" };

const isActionRequired = (notification) => {
  if (!notification) return false;
  if (notification.actionUrl) return true;
  return ["account_updated"].includes(notification.type);
};

const getEmptyState = ({ view, type }) => {
  if (view === "unread") return ["No unread notifications", "You are caught up for the selected category."];
  if (view === "action") return ["No action required", "Nothing in this view needs a response right now."];
  if (view === "history") return ["No read notifications", "Items you have already opened will appear here."];
  if (type) return ["No notifications in this category", "Try a different category or check back after more activity."];
  return ["No notifications yet", "Match, practice, account, and system updates will appear here."];
};

const Notifications = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    notifications,
    unreadCount,
    loading,
    preferences,
    fetchNotifications,
    fetchPreferences,
    updatePreferences,
    markRead,
    markAllRead,
  } = useNotifications();
  const [type, setType] = useState(searchParams.get("type") || "");
  const [view, setView] = useState(
    searchParams.get("view") || (searchParams.get("unread") === "true" ? "unread" : "all"),
  );
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [localPrefs, setLocalPrefs] = useState({});
  const [notice, setNotice] = useState("");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const prefsWrapRef = useRef(null);

  useEffect(() => {
    fetchNotifications({ limit: 50, type, unreadOnly: view === "unread" });
  }, [fetchNotifications, type, view]);

  useEffect(() => {
    const nextType = searchParams.get("type") || "";
    const nextView = searchParams.get("view") || (searchParams.get("unread") === "true" ? "unread" : "all");
    setType(nextType);
    setView(VIEW_OPTIONS.some(([value]) => value === nextView) ? nextView : "all");
  }, [searchParams]);

  useEffect(() => {
    fetchPreferences();
  }, [fetchPreferences]);

  useEffect(() => {
    if (preferences) setLocalPrefs(preferences);
  }, [preferences]);

  const visibleNotifications = useMemo(() => {
    if (view === "action") return notifications.filter(isActionRequired);
    if (view === "history") return notifications.filter((notification) => notification.readAt);
    return notifications;
  }, [notifications, view]);

  const grouped = useMemo(() => {
    const sections = new Map();

    visibleNotifications.forEach((notification) => {
      const label = formatSectionDate(notification.createdAt);
      if (!sections.has(label)) sections.set(label, []);
      sections.get(label).push(notification);
    });

    return Array.from(sections.entries()).map(([label, items]) => ({ label, items }));
  }, [visibleNotifications]);

  const emptyState = getEmptyState({ view, type });

  // Close preferences popover on outside click or Escape — same pattern as NotificationBell
  useEffect(() => {
    if (!prefsOpen) return undefined;

    const handlePointerDown = (event) => {
      if (prefsWrapRef.current?.contains(event.target)) return;
      setPrefsOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setPrefsOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [prefsOpen]);

  const openNotification = async (notification) => {
    if (!notification.readAt) {
      await markRead(notification.notificationId);
    }
    if (notification.actionUrl) navigate(notification.actionUrl);
  };

  const savePreferences = async () => {
    setSavingPrefs(true);
    setNotice("");
    try {
      await updatePreferences(localPrefs);
      setNotice("Preferences saved.");
      setPrefsOpen(false);
    } catch (error) {
      setNotice("Could not save preferences.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const updateFilterParams = (nextType, nextView) => {
    const nextParams = {};
    if (nextType) nextParams.type = nextType;
    if (nextView && nextView !== "all") nextParams.view = nextView;
    setSearchParams(nextParams);
  };

  return (
    <div className="notifications-page product-page-shell">
      <Header title="Notifications" />
      <main className="notifications-shell product-container product-stack">
        <section className="notifications-heading product-page-header">
          <div>
            <span className="product-kicker notifications-kicker">Activity</span>
            <h1>Notifications</h1>
            <p>Review match, practice, account, and system updates.</p>
          </div>
          <div className="notifications-heading-actions">
            <button
              type="button"
              onClick={() => fetchNotifications({ limit: 50, type, unreadOnly: view === "unread", force: true })}
              disabled={loading}
            >
              <RefreshCw size={15} />
              {loading ? "Refreshing" : "Refresh"}
            </button>
            <button type="button" onClick={markAllRead} disabled={unreadCount === 0}>
              <CheckCheck size={15} />
              Read all
            </button>
            {/* Preferences cog — anchored popover, same mechanics as NotificationBell */}
            <div className="notif-prefs-wrap" ref={prefsWrapRef}>
              <button
                type="button"
                className="notif-prefs-trigger"
                onClick={() => { setPrefsOpen((v) => !v); setNotice(""); }}
                aria-label="Notification preferences"
                aria-expanded={prefsOpen}
                aria-haspopup="dialog"
                title="Notification preferences"
              >
                <Settings size={15} />
                Preferences
              </button>

              {prefsOpen && (
                <div className="notif-prefs-popover" role="dialog" aria-label="Notification preferences">
                  <div className="notif-prefs-popover-header">
                    <strong>In-app alerts</strong>
                    <span>Choose which categories appear in your feed.</span>
                  </div>
                  <div className="notification-pref-list">
                    {PREFERENCES.map(([key, label, description]) => (
                      <label key={key} className="notification-pref-row">
                        <input
                          type="checkbox"
                          checked={localPrefs[key] !== false}
                          onChange={(event) =>
                            setLocalPrefs((current) => ({
                              ...current,
                              [key]: event.target.checked,
                            }))
                          }
                        />
                        <span>
                          <strong>{label}</strong>
                          <small>{description}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  {notice && <div className="notification-pref-notice">{notice}</div>}
                  <button
                    type="button"
                    className="notification-save-btn"
                    onClick={savePreferences}
                    disabled={savingPrefs}
                  >
                    <Save size={15} />
                    {savingPrefs ? "Saving" : "Save preferences"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="notifications-layout product-panel">
          <div className="notifications-main">
            <div className="notifications-filter-row">
              <Filter size={16} />
              <select
                value={type}
                onChange={(event) => updateFilterParams(event.target.value, view)}
              >
                {TYPES.map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
              <div className="notifications-view-toggle" aria-label="Notification view">
                {VIEW_OPTIONS.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={view === value ? "is-active" : ""}
                    onClick={() => updateFilterParams(type, value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span>{unreadCount} unread</span>
            </div>

            <div className={`notifications-list-full ${loading ? "is-loading" : ""}`} aria-busy={loading}>
              {loading && grouped.length === 0 ? (
                <div className="notifications-empty learner-empty-state">Loading notifications...</div>
              ) : grouped.length === 0 ? (
                <div className="notifications-empty learner-empty-state">
                  <Bell size={24} />
                  <strong>{emptyState[0]}</strong>
                  <span>{emptyState[1]}</span>
                </div>
              ) : (
                grouped.map((section) => (
                  <section className="notification-date-section" key={section.label}>
                    <h2>{section.label}</h2>
                    {section.items.map((notification) => {
                      const meta = getNotificationMeta(notification);
                      const Icon = meta.icon;
                      const unread = !notification.readAt;
                      const actionRequired = isActionRequired(notification);

                      return (
                        <button
                          type="button"
                          key={notification.notificationId}
                          className={`notification-full-item ${unread ? "is-unread" : ""} ${meta.priority === "high" ? "is-priority" : ""}`}
                          onClick={() => openNotification(notification)}
                        >
                          <span className="notification-full-icon" aria-hidden="true">
                            <Icon size={16} />
                          </span>
                          <span className="notification-full-copy">
                            <span className="notification-full-title-row">
                              <strong>{notification.title}</strong>
                              <span className="notification-full-labels">
                                {unread && <em className="is-unread-label">Unread</em>}
                                {actionRequired && <em className="is-action">Action</em>}
                                <em>{meta.label}</em>
                              </span>
                            </span>
                            {notification.message && <small>{notification.message}</small>}
                          </span>
                          <time title={formatDate(notification.createdAt)}>
                            {formatDate(notification.createdAt)}
                          </time>
                        </button>
                      );
                    })}
                  </section>
                ))
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Notifications;
