import React, { useEffect, useRef, useState } from "react";
import { Megaphone, Send, Settings, Trash2 } from "lucide-react";
import api from "../../services/api";
import { withAdminStepUp, adminStepUpConfig } from "../../services/adminStepUp";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminNotifications.css";

const AdminNotifications = () => {
  const { user } = useAuth();
  const canManageSettings = hasAdminPermission(user, "manage_settings");
  const [form, setForm] = useState({
    audience: "all",
    userId: "",
    priority: "normal",
    title: "",
    message: "",
    actionUrl: "",
  });
  const [cleanup, setCleanup] = useState({
    readRetentionDays: "90",
    expiredRetentionDays: "7",
    unreadRetentionDays: "365",
  });
  const [sending, setSending] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [retentionOpen, setRetentionOpen] = useState(false);
  const retentionWrapRef = useRef(null);

  useEffect(() => {
    if (!retentionOpen) return undefined;

    const handlePointerDown = (event) => {
      if (retentionWrapRef.current?.contains(event.target)) return;
      setRetentionOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setRetentionOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [retentionOpen]);

  if (!canManageSettings) {
    return (
      <AdminAccessDenied message="Your role does not include notification administration." />
    );
  }

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSuccess("");
  };

  const sendAnnouncement = async (event) => {
    event.preventDefault();
    setSending(true);
    setError("");
    setSuccess("");
    try {
      const payload = {
        ...form,
        userId: form.audience === "user" ? Number(form.userId) : null,
        actionUrl: form.actionUrl.trim() || null,
      };
      const response = await withAdminStepUp(
        (token) =>
          api.post(
            "/api/admin/notifications/announcements",
            payload,
            adminStepUpConfig(token),
          ),
        "Send an in-app announcement to the selected audience.",
      );
      const data = response.data?.data || {};
      setSuccess(`Announcement sent to ${data.created || 0} of ${data.targeted || 0} targeted users.`);
      setForm((current) => ({ ...current, title: "", message: "", actionUrl: "" }));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to send announcement."));
    } finally {
      setSending(false);
    }
  };

  const runCleanup = async () => {
    setCleaning(true);
    setError("");
    setSuccess("");
    try {
      const response = await withAdminStepUp(
        (token) =>
          api.post(
            "/api/admin/notifications/cleanup",
            cleanup,
            adminStepUpConfig(token),
          ),
        "Delete expired and old notification records.",
      );
      setSuccess(`Cleanup removed ${response.data?.data?.deletedCount || 0} notification records.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to clean up notifications."));
    } finally {
      setCleaning(false);
    }
  };

  return (
    <div className="admin-notifications-page">
      <div className="page-header">
        <div>
          <span className="admin-kicker">System</span>
          <h1>Notifications</h1>
          <p>Send in-app announcements and maintain notification retention.</p>
        </div>

        <div className="admin-notification-header-actions admin-page-actions">
          <div className="admin-retention-wrap" ref={retentionWrapRef}>
            <button
              type="button"
              className="admin-retention-trigger product-action-button is-secondary"
              onClick={() => setRetentionOpen((current) => !current)}
              aria-label="Retention cleanup"
              aria-expanded={retentionOpen}
              aria-haspopup="dialog"
              title="Retention cleanup"
            >
              <Settings size={15} />
              Retention cleanup
            </button>

            {retentionOpen && (
              <div className="admin-retention-popover" role="dialog" aria-label="Retention cleanup">
                <div className="admin-retention-popover-header">
                  <div>
                    <Trash2 size={18} />
                    <strong>Retention cleanup</strong>
                  </div>
                  <span>
                    These values only apply to the cleanup run you start now. They do not change a saved system policy.
                  </span>
                </div>

                <div className="admin-cleanup-form">
                  <label>
                    <span>Read retention days</span>
                    <input
                      type="number"
                      min="1"
                      max="730"
                      value={cleanup.readRetentionDays}
                      onChange={(event) =>
                        setCleanup((current) => ({
                          ...current,
                          readRetentionDays: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span>Expired retention days</span>
                    <input
                      type="number"
                      min="0"
                      max="90"
                      value={cleanup.expiredRetentionDays}
                      onChange={(event) =>
                        setCleanup((current) => ({
                          ...current,
                          expiredRetentionDays: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span>Unread retention days</span>
                    <input
                      type="number"
                      min="30"
                      max="1095"
                      value={cleanup.unreadRetentionDays}
                      onChange={(event) =>
                        setCleanup((current) => ({
                          ...current,
                          unreadRetentionDays: event.target.value,
                        }))
                      }
                    />
                  </label>

                  <div className="admin-retention-warning">
                    Cleanup permanently removes matching notification records while preserving recent history based on the values above.
                  </div>

                  <button type="button" className="product-action-button" onClick={runCleanup} disabled={cleaning}>
                    <Trash2 size={15} />
                    {cleaning ? "Cleaning" : "Run cleanup"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}
      {success && (
        <ErrorMessage message={success} type="success" onDismiss={() => setSuccess("")} />
      )}

      <div className="admin-notification-grid">
        <section className="admin-notification-panel admin-panel">
          <div className="admin-notification-panel-heading">
            <Megaphone size={18} />
            <div>
              <h2>Announcement</h2>
              <p>Send an in-app notice. Critical notices ignore system opt-outs.</p>
            </div>
          </div>

          <form className="admin-announcement-form admin-form-grid" onSubmit={sendAnnouncement}>
            <label className="admin-form-field">
              <span>Audience</span>
              <select
                value={form.audience}
                onChange={(event) => updateForm("audience", event.target.value)}
              >
                <option value="all">All active users</option>
                <option value="admins">Admins</option>
                <option value="active_competitors">Active competitors</option>
                <option value="user">One user</option>
              </select>
            </label>

            {form.audience === "user" && (
              <label className="admin-form-field">
                <span>User ID</span>
                <input
                  type="number"
                  min="1"
                  value={form.userId}
                  onChange={(event) => updateForm("userId", event.target.value)}
                  required
                />
              </label>
            )}

            <label className="admin-form-field">
              <span>Priority</span>
              <select
                value={form.priority}
                onChange={(event) => updateForm("priority", event.target.value)}
              >
                <option value="normal">Normal</option>
                <option value="critical">Critical</option>
              </select>
            </label>

            <label className="admin-form-field">
              <span>Title</span>
              <input
                value={form.title}
                maxLength={160}
                onChange={(event) => updateForm("title", event.target.value)}
                required
              />
            </label>

            <label className="admin-form-field">
              <span>Message</span>
              <textarea
                value={form.message}
                maxLength={1200}
                rows={6}
                onChange={(event) => updateForm("message", event.target.value)}
                required
              />
            </label>

            <label className="admin-form-field">
              <span>Action URL</span>
              <input
                value={form.actionUrl}
                placeholder="/dashboard"
                onChange={(event) => updateForm("actionUrl", event.target.value)}
              />
            </label>

            <button type="submit" className="product-action-button" disabled={sending}>
              <Send size={15} />
              {sending ? "Sending" : "Send announcement"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};

export default AdminNotifications;
