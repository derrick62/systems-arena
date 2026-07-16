/**
 * AdminAuditLogs.jsx
 * ------------------
 * Review surface for sensitive admin mutations captured by the backend audit
 * trail. Operators use this page to answer who changed what and when.
 */

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, RefreshCw, ScrollText } from "lucide-react";
import api from "../../services/api";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import "./AdminAuditLogs.css";

const formatDate = (value) => {
  if (!value) return "Unknown";
  return new Date(value).toLocaleString();
};

const AdminAuditLogs = () => {
  const { user } = useAuth();
  const canViewAudit = hasAdminPermission(user, "view_audit");
  const [logs, setLogs] = useState([]);
  const [filters, setFilters] = useState({
    action: "",
    entityType: "",
    adminUserId: "",
    category: "",
    severity: "",
    status: "",
  });
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchLogs = async ({ silent = false, nextFilters = filters } = {}) => {
    if (!canViewAudit) return;
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const params = new URLSearchParams({ limit: "100" });
      Object.entries(nextFilters).forEach(([key, value]) => {
        if (String(value || "").trim()) params.set(key, value.trim());
      });
      const response = await api.get(`/api/admin/audit-logs?${params.toString()}`);
      setLogs(response.data.data || []);
    } catch (err) {
      setError("Audit logs are unavailable.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (canViewAudit) fetchLogs();
  }, [canViewAudit]);

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const applyFilters = (event) => {
    event.preventDefault();
    fetchLogs();
  };

  const resetFilters = () => {
    const cleared = {
      action: "",
      entityType: "",
      adminUserId: "",
      category: "",
      severity: "",
      status: "",
    };
    setFilters(cleared);
    fetchLogs({ nextFilters: cleared });
  };

  const renderBadge = (type, value) => (
    <span className={`audit-badge audit-badge-${type} audit-${type}-${value || "unknown"}`}>
      {value || "unknown"}
    </span>
  );

  if (!canViewAudit) {
    return (
      <AdminAccessDenied message="Your role does not include audit log access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-audit-page">
        <div className="page-header">
          <div>
            <span className="admin-kicker">System</span>
            <h1>Audit Logs</h1>
            <p>Recent sensitive admin actions.</p>
          </div>
        </div>
        <LoadingSkeleton variant="card" lines={6} />
      </div>
    );
  }

  return (
    <div className="admin-audit-page">
      <div className="page-header">
        <div>
          <span className="admin-kicker">System</span>
          <h1>Audit Logs</h1>
          <p>Recent sensitive admin actions.</p>
        </div>
        <div className="admin-page-actions">
          <button
            className="admin-refresh-btn"
            type="button"
            onClick={() => fetchLogs({ silent: true })}
            disabled={refreshing}
          >
            <RefreshCw size={15} />
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <ErrorMessage
          message={error}
          type="error"
          onDismiss={() => setError("")}
        />
      )}

      <form className="audit-filter-row" onSubmit={applyFilters}>
        <input
          className="form-input"
          value={filters.action}
          onChange={(e) => updateFilter("action", e.target.value)}
          placeholder="Action, e.g. problem.archive"
        />
        <input
          className="form-input"
          value={filters.entityType}
          onChange={(e) => updateFilter("entityType", e.target.value)}
          placeholder="Entity, e.g. problem"
        />
        <input
          className="form-input"
          value={filters.adminUserId}
          onChange={(e) => updateFilter("adminUserId", e.target.value)}
          placeholder="Admin user ID"
        />
        <select
          className="form-input"
          value={filters.category}
          onChange={(e) => updateFilter("category", e.target.value)}
        >
          <option value="">All categories</option>
          <option value="security">Security</option>
          <option value="content">Content</option>
          <option value="settings">Settings</option>
          <option value="session">Session</option>
          <option value="import">Import</option>
          <option value="system">System</option>
        </select>
        <select
          className="form-input"
          value={filters.severity}
          onChange={(e) => updateFilter("severity", e.target.value)}
        >
          <option value="">All severities</option>
          <option value="info">Info</option>
          <option value="warning">Warning</option>
          <option value="critical">Critical</option>
        </select>
        <select
          className="form-input"
          value={filters.status}
          onChange={(e) => updateFilter("status", e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="denied">Denied</option>
        </select>
        <button className="admin-refresh-btn" type="submit">Filter</button>
        <button className="admin-refresh-btn" type="button" onClick={resetFilters}>Reset</button>
      </form>

      {logs.length === 0 ? (
        <section className="audit-empty-state">
          <ScrollText size={24} />
          <h2>No audit records yet</h2>
          <p>Admin mutations will appear here after they are recorded.</p>
        </section>
      ) : (
        <section className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Admin</th>
                <th>Action</th>
                <th>Class</th>
                <th>Target</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <React.Fragment key={log.audit_id}>
                  <tr>
                    <td>{formatDate(log.created_at)}</td>
                    <td>{log.admin_username || `User ${log.admin_user_id || "unknown"}`}</td>
                    <td>
                      <span className="audit-action-pill">{log.action}</span>
                    </td>
                    <td>
                      <div className="audit-badge-stack">
                        {renderBadge("category", log.category)}
                        {renderBadge("severity", log.severity)}
                        {renderBadge("status", log.status)}
                      </div>
                    </td>
                    <td>
                      {log.entity_type}
                      {log.entity_id ? ` #${log.entity_id}` : ""}
                    </td>
                    <td>
                      <button
                        className="audit-summary-button"
                        type="button"
                        onClick={() =>
                          setExpandedId(expandedId === log.audit_id ? null : log.audit_id)
                        }
                      >
                        {expandedId === log.audit_id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        <span>{log.summary}</span>
                      </button>
                    </td>
                  </tr>
                  {expandedId === log.audit_id && (
                    <tr className="audit-detail-row">
                      <td colSpan="6">
                        <div className="audit-detail-grid">
                          <div>
                            <strong>Classification</strong>
                            <span>{log.category || "system"} · {log.severity || "info"} · {log.status || "success"}</span>
                            <small>{log.action}</small>
                          </div>
                          <div>
                            <strong>Network</strong>
                            <span>{log.ip_address || "No IP captured"}</span>
                            <small>{log.user_agent || "No user agent captured"}</small>
                          </div>
                          <div>
                            <strong>Metadata</strong>
                            <pre>{JSON.stringify(log.metadata || {}, null, 2)}</pre>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};

export default AdminAuditLogs;
