import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  SlidersHorizontal,
  Trash2,
  UserRound,
  UserX,
} from "lucide-react";
import Header from "../../components/Header/Header";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import ConfirmModal from "../../components/ConfirmModal";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import { clearAccessToken } from "../../services/authTokenStore";
import { getErrorMessage } from "../../utils/errorHandling";
import "./Profile.css";

const PasswordField = ({
  label,
  value,
  onChange,
  visible,
  onToggle,
  autoComplete,
}) => (
  <label className="profile-security-field">
    <span>{label}</span>
    <div className="profile-security-password">
      <input
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        required
      />
      <button type="button" onClick={onToggle} aria-label={visible ? "Hide password" : "Show password"}>
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  </label>
);

const ProfileSecurity = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { logout, updateUser } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [accountSettings, setAccountSettings] = useState(null);
  const [nextUsername, setNextUsername] = useState("");
  const [nextEmail, setNextEmail] = useState("");
  const [privacy, setPrivacy] = useState({
    profileVisible: true,
    showActivity: true,
    showStats: true,
  });
  const [deletionReason, setDeletionReason] = useState("");
  const [visible, setVisible] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const applyAccountSettings = (settings) => {
    if (!settings) return;
    setAccountSettings(settings);
    setNextUsername(settings.username || "");
    setNextEmail(settings.pendingEmail || settings.email || "");
    setPrivacy({
      profileVisible: settings.profilePrivacy?.profileVisible !== false,
      showActivity: settings.profilePrivacy?.showActivity !== false,
      showStats: settings.profilePrivacy?.showStats !== false,
    });
  };

  useEffect(() => {
    let mounted = true;

    const loadSettings = async () => {
      try {
        const response = await api.get("/api/auth/account/settings");
        if (mounted) applyAccountSettings(response.data?.data);
      } catch (err) {
        if (mounted) {
          setError(getErrorMessage(err, "Failed to load account settings."));
        }
      }
    };

    loadSettings();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const token = searchParams.get("emailChangeToken");
    if (!token) return;

    const confirmEmail = async () => {
      setLoading(true);
      setError("");
      setSuccess("");
      try {
        const response = await api.post("/api/auth/email-change/confirm", { token });
        applyAccountSettings(response.data?.data);
        if (response.data?.user) updateUser(response.data.user);
        setSuccess("Email address updated.");
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete("emailChangeToken");
        setSearchParams(nextParams, { replace: true });
      } catch (err) {
        setError(getErrorMessage(err, "Failed to confirm email change."));
      } finally {
        setLoading(false);
      }
    };

    confirmEmail();
  }, [searchParams, setSearchParams, updateUser]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await api.post("/api/auth/change-password", {
        currentPassword,
        newPassword,
      });

      clearAccessToken();
      localStorage.removeItem("user");
      sessionStorage.setItem(
        "loginMessage",
        "Password changed successfully. Please log in again.",
      );
      navigate("/login");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to change password. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const toggleVisible = (field) => {
    setVisible((current) => ({ ...current, [field]: !current[field] }));
  };

  const finishSignedOutAction = (message) => {
    clearAccessToken();
    localStorage.removeItem("user");
    sessionStorage.setItem("loginMessage", message);
    navigate("/login");
  };

  const handleExportData = async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.get("/api/auth/account/export", {
        responseType: "blob",
      });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `systems-arena-account-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
      setSuccess("Account export downloaded.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to export account data."));
    } finally {
      setLoading(false);
    }
  };

  const handleUsernameChange = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.put("/api/auth/account/username", {
        username: nextUsername,
      });
      applyAccountSettings(response.data?.data);
      if (response.data?.user) updateUser(response.data.user);
      setSuccess("Username updated.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update username."));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailChange = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.post("/api/auth/account/email-change", {
        email: nextEmail,
      });
      setAccountSettings((current) => ({
        ...(current || {}),
        pendingEmail: response.data?.pendingEmail || nextEmail,
      }));
      setSuccess(
        response.data?.verifyLink
          ? `Verification link generated: ${response.data.verifyLink}`
          : "Check the new email address to confirm this change.",
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to request email change."));
    } finally {
      setLoading(false);
    }
  };

  const handlePrivacyChange = async (key) => {
    const nextPrivacy = { ...privacy, [key]: !privacy[key] };
    setPrivacy(nextPrivacy);
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.put("/api/auth/account/privacy", {
        profilePrivacy: nextPrivacy,
      });
      applyAccountSettings(response.data?.data);
      setSuccess("Privacy settings saved.");
    } catch (err) {
      setPrivacy(privacy);
      setError(getErrorMessage(err, "Failed to save privacy settings."));
    } finally {
      setLoading(false);
    }
  };

  const openAccountAction = (type) => {
    const actions = {
      logoutAll: {
        type,
        title: "Sign Out Everywhere",
        message: "This signs out this browser and every other device using your account.",
        confirmLabel: "Sign Out Everywhere",
        variant: "danger",
        details: [
          { label: "Current browser", value: "Signed out" },
          { label: "Other devices", value: "Signed out" },
        ],
      },
      deactivate: {
        type,
        title: "Deactivate Account",
        message: "This disables your account until an admin re-enables it. You will be signed out immediately.",
        confirmLabel: "Deactivate Account",
        variant: "danger",
        details: [
          { label: "Login access", value: "Disabled" },
          { label: "Progress data", value: "Retained" },
        ],
      },
      deleteRequest: {
        type,
        title: "Request Account Deletion",
        message: "This records a deletion request for admin review and signs you out immediately.",
        confirmLabel: "Request Deletion",
        variant: "danger",
        details: [
          { label: "Request status", value: "Recorded" },
          { label: "Account access", value: "Signed out" },
        ],
      },
    };

    setError("");
    setSuccess("");
    setConfirmAction(actions[type]);
  };

  const handleConfirmedAccountAction = async () => {
    if (!confirmAction) return;
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (confirmAction.type === "logoutAll") {
        await api.post("/api/auth/logout-all");
        setConfirmAction(null);
        logout("All devices were signed out.");
        return;
      }

      if (confirmAction.type === "deactivate") {
        await api.post("/api/auth/deactivate");
        setConfirmAction(null);
        finishSignedOutAction("Your account has been deactivated.");
        return;
      }

      if (confirmAction.type === "deleteRequest") {
        await api.post("/api/auth/delete-request", {
          reason: deletionReason,
        });
        setConfirmAction(null);
        finishSignedOutAction("Your account deletion request has been recorded.");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Account action failed. Please try again."));
      setConfirmAction(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="profile-page product-page-shell">
      <Header title="Live Code Arena" />
      <main className="profile-container product-container product-stack">
        <section className="profile-security-shell">
          <Link to="/profile" className="profile-security-back">
            <ArrowLeft size={16} />
            Back to Profile
          </Link>

          <div className="profile-security-heading">
            <div className="profile-security-icon">
              <KeyRound size={22} />
            </div>
            <div>
              <span className="profile-kicker">Account Settings</span>
              <h1>Security, privacy, and account controls</h1>
              <p>Manage sign-in, profile identity, data export, privacy, sessions, and account lifecycle.</p>
            </div>
          </div>

          <div className="profile-security-layout">
            <form className="profile-security-form" onSubmit={handleSubmit}>
              {error && (
                <ErrorMessage
                  message={error}
                  type="error"
                  onDismiss={() => setError("")}
                />
              )}
              {success && (
                <ErrorMessage
                  message={success}
                  type="success"
                  onDismiss={() => setSuccess("")}
                />
              )}

              <PasswordField
                label="Current password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                visible={visible.current}
                onToggle={() => toggleVisible("current")}
                autoComplete="current-password"
              />

              <PasswordField
                label="New password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                visible={visible.next}
                onToggle={() => toggleVisible("next")}
                autoComplete="new-password"
              />

              <PasswordField
                label="Confirm new password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                visible={visible.confirm}
                onToggle={() => toggleVisible("confirm")}
                autoComplete="new-password"
              />

              <div className="profile-security-actions">
                <button type="button" className="btn btn-secondary" onClick={() => navigate("/profile")}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>

            <aside className="profile-security-guidance" aria-label="Password requirements">
              <div className="profile-security-guidance-title">
                <LockKeyhole size={16} />
                Password Rules
              </div>
              <ul>
                <li><CheckCircle2 size={14} /> At least 8 characters</li>
                <li><CheckCircle2 size={14} /> Uppercase and lowercase letters</li>
                <li><CheckCircle2 size={14} /> At least one number</li>
                <li><CheckCircle2 size={14} /> Not the same as your current password</li>
              </ul>
              <p>
                After this change, active sessions are revoked and you will log in again.
              </p>
            </aside>
          </div>

          <div className="profile-security-recovery">
            <span>Forgot your current password?</span>
            <Link to="/forgot-password">Send a reset link instead</Link>
          </div>

          <section className="profile-account-controls" aria-label="Account data and identity">
            <div className="profile-account-controls-heading">
              <div>
                <span className="profile-kicker">Account Data</span>
                <h2>Identity, email, and export</h2>
                <p>Manage the profile details that affect login, ownership, and portability.</p>
              </div>
              <SlidersHorizontal size={20} />
            </div>

            <div className="profile-account-action-list">
              <article className="profile-account-action">
                <div>
                  <Download size={18} />
                  <span>
                    <strong>Export account data</strong>
                    <small>Downloads your account, progress, activity, notifications, rewards, and reports.</small>
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleExportData}
                  disabled={loading}
                >
                  Export
                </button>
              </article>
            </div>

            <form className="profile-account-inline-form" onSubmit={handleUsernameChange}>
              <label className="profile-security-field">
                <span>Username</span>
                <input
                  type="text"
                  value={nextUsername}
                  onChange={(event) => setNextUsername(event.target.value)}
                  minLength={3}
                  maxLength={24}
                  pattern="[A-Za-z0-9_]+"
                  autoComplete="username"
                />
                <small>
                  3-24 letters, numbers, or underscores. Changes are limited to once every {accountSettings?.usernameChangeCooldownDays || 30} days.
                </small>
              </label>
              <button type="submit" className="btn btn-secondary" disabled={loading}>
                <UserRound size={15} />
                Save Username
              </button>
            </form>

            <form className="profile-account-inline-form" onSubmit={handleEmailChange}>
              <label className="profile-security-field">
                <span>Email address</span>
                <input
                  type="email"
                  value={nextEmail}
                  onChange={(event) => setNextEmail(event.target.value)}
                  autoComplete="email"
                />
                <small>
                  Current: {accountSettings?.email || "Loading"}
                  {accountSettings?.pendingEmail ? ` - pending: ${accountSettings.pendingEmail}` : ""}
                </small>
              </label>
              <button type="submit" className="btn btn-secondary" disabled={loading}>
                <Mail size={15} />
                Verify Email
              </button>
            </form>
          </section>

          <section className="profile-account-controls" aria-label="Profile privacy">
            <div className="profile-account-controls-heading">
              <div>
                <span className="profile-kicker">Privacy</span>
                <h2>Profile visibility</h2>
                <p>Choose what other users can see if public profile surfaces are enabled later.</p>
              </div>
              <Eye size={20} />
            </div>

            <div className="profile-privacy-list">
              {[
                ["profileVisible", "Public profile", "Allow your profile to appear in learner-facing profile views."],
                ["showActivity", "Activity visibility", "Show recent learning activity on your profile."],
                ["showStats", "Stats visibility", "Show match and practice stats on your profile."],
              ].map(([key, title, description]) => (
                <label key={key} className="profile-privacy-row">
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(privacy[key])}
                    onChange={() => handlePrivacyChange(key)}
                    disabled={loading}
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="profile-account-controls profile-account-danger-zone" aria-label="Account controls">
            <div className="profile-account-controls-heading">
              <div>
                <span className="profile-kicker">Account Controls</span>
                <h2>Session and account lifecycle</h2>
                <p>These actions affect your access immediately. Use them only when you mean to change account state.</p>
              </div>
              <AlertTriangle size={20} />
            </div>

            <div className="profile-account-action-list">
              <article className="profile-account-action">
                <div>
                  <LogOut size={18} />
                  <span>
                    <strong>Sign out everywhere</strong>
                    <small>Revokes refresh sessions on every device.</small>
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => openAccountAction("logoutAll")}
                  disabled={loading}
                >
                  Sign Out All
                </button>
              </article>

              <article className="profile-account-action danger">
                <div>
                  <UserX size={18} />
                  <span>
                    <strong>Deactivate account</strong>
                    <small>Disables login until an admin re-enables the account.</small>
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => openAccountAction("deactivate")}
                  disabled={loading}
                >
                  Deactivate
                </button>
              </article>

              <article className="profile-account-action danger">
                <div>
                  <Trash2 size={18} />
                  <span>
                    <strong>Request deletion</strong>
                    <small>Records a deletion request for admin review.</small>
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => openAccountAction("deleteRequest")}
                  disabled={loading}
                >
                  Request
                </button>
              </article>
            </div>

            <label className="profile-deletion-reason">
              <span>Optional deletion reason</span>
              <textarea
                value={deletionReason}
                onChange={(event) => setDeletionReason(event.target.value)}
                maxLength={255}
                rows={3}
                placeholder="Share context for the admin handling your request."
              />
            </label>
          </section>
        </section>
      </main>

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ""}
        message={confirmAction?.message || ""}
        details={confirmAction?.details || []}
        confirmLabel={confirmAction?.confirmLabel || "Confirm"}
        variant={confirmAction?.variant || "primary"}
        loading={loading}
        onConfirm={handleConfirmedAccountAction}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};

export default ProfileSecurity;
