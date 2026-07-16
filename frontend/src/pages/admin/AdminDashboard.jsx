/**
 * Compact, permission-aware admin overview.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Flag,
  ScrollText,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import api from "../../services/api";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import {
  canAccessAdmin,
  hasAdminPermission,
  hasAnyAdminPermission,
} from "../../utils/adminPermissions";
import "./AdminDashboard.css";

const getNumber = (value) => Number(value || 0);

const getContentMetrics = (stats) => {
  const health = stats?.contentHealth || {};
  const totalProblems = getNumber(health.total || stats?.problems);
  const issueCount = [
    "missing_tests",
    "missing_secret_tests",
    "missing_tags",
    "missing_hints",
    "missing_explanations",
    "missing_learning_goals",
    "missing_patterns",
    "missing_variant_groups",
    "invalid_function_format",
  ].reduce((total, key) => total + getNumber(health[key]), 0);
  const criticalIssueCount =
    getNumber(health.missing_tests) +
    getNumber(health.missing_secret_tests) +
    getNumber(health.invalid_function_format);
  const maxSignals = totalProblems * 9;
  const readiness = totalProblems > 0
    ? Math.round((Math.max(maxSignals - issueCount, 0) / maxSignals) * 100)
    : 0;

  return { totalProblems, issueCount, criticalIssueCount, readiness };
};

const getReadiness = (score) => {
  if (score >= 80) return { tone: "good", label: "Healthy" };
  if (score >= 55) return { tone: "warn", label: "Needs review" };
  return { tone: "bad", label: "Blocked" };
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageUsers = hasAdminPermission(user, "manage_users");
  const canManageContent = hasAdminPermission(user, "manage_content");
  const canViewAudit = hasAdminPermission(user, "view_audit");
  const hasDashboardAccess = canAccessAdmin(user);
  const hasStatsAccess = hasAnyAdminPermission(user, [
    "manage_users",
    "manage_content",
    "manage_settings",
  ]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/api/admin/stats");
      setStats(response.data.data);
    } catch (err) {
      setError("Failed to load statistics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasDashboardAccess && hasStatsAccess) {
      fetchStats();
      return;
    }
    setStats({});
    setLoading(false);
  }, [fetchStats, hasDashboardAccess, hasStatsAccess]);

  const numberFormat = useMemo(() => new Intl.NumberFormat(), []);
  const { totalProblems, issueCount, criticalIssueCount, readiness } = useMemo(
    () => getContentMetrics(stats),
    [stats],
  );
  const readinessState = getReadiness(readiness);
  const activeSessions = getNumber(stats?.activeSessions);
  const totalMatches = getNumber(stats?.totalMatches);
  const totalUsers = getNumber(stats?.users);
  const pendingDeletionRequests = getNumber(stats?.pendingDeletionRequests);
  const openContentReports = getNumber(stats?.openContentReports);

  const attentionItems = [
    canManageUsers && {
      label: "Active sessions",
      value: activeSessions,
      detail: activeSessions ? "Live matches may need monitoring." : "No live matches need attention.",
      route: "/admin/sessions?status=active",
      icon: Activity,
      tone: activeSessions ? "warn" : "good",
    },
    canManageUsers && {
      label: "Deletion requests",
      value: pendingDeletionRequests,
      detail: pendingDeletionRequests ? "Account requests awaiting a decision." : "No pending account requests.",
      route: "/admin/deletion-requests?status=requested",
      icon: Trash2,
      tone: pendingDeletionRequests ? "bad" : "good",
    },
    canManageContent && {
      label: "Content reports",
      value: openContentReports,
      detail: openContentReports ? "Open or reviewing reports." : "No unresolved content reports.",
      route: "/admin/content-reports?status=open",
      icon: Flag,
      tone: openContentReports ? "warn" : "good",
    },
    canManageContent && {
      label: "Judging blockers",
      value: criticalIssueCount,
      detail: criticalIssueCount ? "Problems missing required judging data." : "Core judging checks are healthy.",
      route: "/admin/problems?health=judge-blockers",
      icon: AlertTriangle,
      tone: criticalIssueCount ? "bad" : "good",
    },
  ].filter(Boolean);

  if (!hasDashboardAccess) {
    return <AdminAccessDenied message="Your role does not include admin dashboard access." />;
  }

  if (loading) {
    return (
      <div className="admin-dashboard">
        <DashboardHeading />
        <div className="admin-dashboard-skeleton-grid">
          {[1, 2, 3].map((item) => <LoadingSkeleton key={item} variant="card" lines={2} />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-dashboard">
        <DashboardHeading />
        <ErrorMessage message={error} type="error" onDismiss={() => setError("")} />
      </div>
    );
  }

  const hasOperationalWorkspace = canManageUsers || canManageContent;

  return (
    <div className="admin-dashboard">
      <DashboardHeading />

      {attentionItems.length > 0 && (
        <section className="admin-attention-section" aria-labelledby="admin-attention-title">
          <div className="admin-section-heading">
            <div>
              <span className="admin-kicker">Work queues</span>
              <h2 id="admin-attention-title">Needs attention</h2>
            </div>
            <p>Open a queue to review the underlying items.</p>
          </div>
          <div className="admin-attention-grid">
            {attentionItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  className={`admin-attention-card attention-${item.tone}`}
                  key={item.label}
                  onClick={() => navigate(item.route)}
                >
                  <span className="admin-attention-icon"><Icon size={17} aria-hidden="true" /></span>
                  <span className="admin-attention-copy">
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <b>{numberFormat.format(item.value)}</b>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {hasOperationalWorkspace && (
        <section className="admin-summary-grid" aria-label="Operational summary">
          {canManageContent && (
            <article className="admin-summary-card">
              <div className="admin-summary-heading">
                <span className="admin-summary-icon"><ShieldCheck size={17} aria-hidden="true" /></span>
                <div>
                  <span className="admin-kicker">Catalog readiness</span>
                  <strong>{readiness}%</strong>
                </div>
                <span className={`admin-state-pill state-${readinessState.tone}`}>{readinessState.label}</span>
              </div>
              <div className="readiness-meter" aria-hidden="true">
                <div className="readiness-fill" style={{ width: `${readiness}%` }} />
              </div>
              <div className="admin-summary-footer">
                <span>{numberFormat.format(issueCount)} gaps across {numberFormat.format(totalProblems)} problems</span>
                <button onClick={() => navigate("/admin/problems")}>Review problems</button>
              </div>
            </article>
          )}

          {canManageUsers && (
            <article className="admin-summary-card">
              <div className="admin-summary-heading">
                <span className="admin-summary-icon"><Activity size={17} aria-hidden="true" /></span>
                <div>
                  <span className="admin-kicker">Platform pulse</span>
                  <strong>{numberFormat.format(totalUsers)} users</strong>
                </div>
              </div>
              <div className="admin-summary-footer admin-platform-summary">
                <span>{numberFormat.format(totalMatches)} completed matches</span>
                <button onClick={() => navigate("/admin/analytics")}>View analytics</button>
              </div>
            </article>
          )}
        </section>
      )}

      {!hasOperationalWorkspace && (
        <section className="admin-viewer-panel">
          <span className="admin-summary-icon"><ScrollText size={18} aria-hidden="true" /></span>
          <div>
            <span className="admin-kicker">Available workspace</span>
            <h2>{canViewAudit ? "Audit review" : "Admin profile"}</h2>
            <p>{canViewAudit ? "Review administrative changes, security events, and decisions." : "Review your administrative account."}</p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate(canViewAudit ? "/admin/audit-logs" : "/admin/profile")}>
            Open workspace
          </button>
        </section>
      )}
    </div>
  );
};

const DashboardHeading = () => (
  <div className="admin-dashboard-heading">
    <div>
      <span className="admin-kicker">Admin overview</span>
      <h1>Operational Dashboard</h1>
      <p>Current work, content health, and platform activity.</p>
    </div>
  </div>
);

export default AdminDashboard;
