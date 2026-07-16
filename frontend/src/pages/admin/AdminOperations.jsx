/**
 * AdminOperations.jsx
 * -------------------
 * Human-facing operations view backed by the same readiness data used by
 * monitoring tools.
 */

import React, { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  RefreshCw,
  Server,
} from "lucide-react";
import api from "../../services/api";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { canViewOperations } from "../../utils/adminPermissions";
import "./AdminOperations.css";

const numberFormat = new Intl.NumberFormat();

const healthOrder = [
  ["database", "Database", Database],
  ["redis", "Redis", Server],
  ["piston", "Piston", Cpu],
  ["queue", "Queue", BarChart3],
  ["worker", "Worker", Activity],
];

const getHealthClass = (check) => {
  if (!check) return "health-unknown";
  if (!check.healthy) return "health-failed";
  if (check.degraded) return "health-degraded";
  return "health-ok";
};

const getHealthLabel = (check) => {
  if (!check) return "Unknown";
  if (!check.healthy) return "Failed";
  if (check.degraded) return "Degraded";
  return "OK";
};

const formatUptime = (seconds) => {
  const uptimeSeconds = Number(seconds || 0);

  if (uptimeSeconds >= 86400) {
    return `${Math.floor(uptimeSeconds / 86400)}d ${Math.floor(
      (uptimeSeconds % 86400) / 3600,
    )}h`;
  }

  if (uptimeSeconds >= 3600) {
    return `${Math.floor(uptimeSeconds / 3600)}h ${Math.floor(
      (uptimeSeconds % 3600) / 60,
    )}m`;
  }

  return `${Math.floor(uptimeSeconds / 60)}m`;
};

const AdminOperations = () => {
  const { user } = useAuth();
  const canAccess = canViewOperations(user);
  const [systemHealth, setSystemHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchHealth = async ({ silent = false } = {}) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const response = await api.get("/api/admin/health");
      setSystemHealth(response.data.data);
    } catch (err) {
      setError("System health is unavailable.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (canAccess) fetchHealth();
  }, [canAccess]);

  if (!canAccess) {
    return (
      <AdminAccessDenied message="Your role does not include system operations access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-operations-page">
        <div className="page-header">
          <div>
            <span className="admin-kicker">System</span>
            <h1>Operations</h1>
            <p>Dependency readiness and queue processing status.</p>
          </div>
        </div>
        <div className="operations-health-grid">
          {[1, 2, 3, 4, 5].map((item) => (
            <LoadingSkeleton key={item} variant="card" lines={2} />
          ))}
        </div>
      </div>
    );
  }

  const healthChecks = systemHealth?.checks || {};
  const queueCounts = healthChecks.queue?.counts || {};
  const visibleWorkers = Number(healthChecks.worker?.workers?.count || 0);
  const uptimeLabel = formatUptime(systemHealth?.liveness?.uptimeSeconds);
  const lastChecked = systemHealth?.timestamp
    ? new Date(systemHealth.timestamp).toLocaleString()
    : "Not checked";

  return (
    <div className="admin-operations-page">
      <div className="page-header">
        <div>
          <span className="admin-kicker">System</span>
          <h1>Operations</h1>
          <p>Dependency readiness and queue processing status.</p>
        </div>
        <div className="admin-page-actions">
          <span className="admin-meta-text">Last checked {lastChecked}</span>
          <button
            className="admin-refresh-btn"
            type="button"
            onClick={() => fetchHealth({ silent: true })}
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

      <section className="operations-summary-grid">
        <div className="operations-summary-card">
          <span>Readiness</span>
          <strong>
            {systemHealth?.status === "ready"
              ? "Ready"
              : systemHealth
                ? "Not Ready"
                : "Unknown"}
          </strong>
        </div>
        <div className="operations-summary-card">
          <span>API Uptime</span>
          <strong>{uptimeLabel}</strong>
        </div>
        <div className="operations-summary-card">
          <span>Visible Workers</span>
          <strong>{numberFormat.format(visibleWorkers)}</strong>
        </div>
      </section>

      <section className="operations-health-grid">
        {healthOrder.map(([key, label, Icon]) => {
          const check = healthChecks[key];
          return (
            <div key={key} className={`operations-health-card ${getHealthClass(check)}`}>
              <div className="operations-health-title">
                <Icon size={16} />
                <span>{label}</span>
              </div>
              <strong>{getHealthLabel(check)}</strong>
              <small>{check?.message || "No signal reported yet."}</small>
            </div>
          );
        })}
      </section>

      <section className="operations-metrics-strip">
        <div>
          <span>Waiting</span>
          <strong>{numberFormat.format(queueCounts.waiting || 0)}</strong>
        </div>
        <div>
          <span>Active</span>
          <strong>{numberFormat.format(queueCounts.active || 0)}</strong>
        </div>
        <div>
          <span>Delayed</span>
          <strong>{numberFormat.format(queueCounts.delayed || 0)}</strong>
        </div>
        <div>
          <span>Completed</span>
          <strong>{numberFormat.format(queueCounts.completed || 0)}</strong>
        </div>
        <div>
          <span>Failed</span>
          <strong>{numberFormat.format(queueCounts.failed || 0)}</strong>
        </div>
      </section>
    </div>
  );
};

export default AdminOperations;
