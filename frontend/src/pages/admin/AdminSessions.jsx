/**
 * AdminSessions.jsx - Session Monitoring Page
 * -------------------------------------------
 * List all active and recent sessions with filters.
 */

import React, { useCallback, useMemo, useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Eye, RefreshCw, Search } from "lucide-react";
import api from "../../services/api";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import AdminPagination from "../../components/admin/AdminPagination";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import useDebouncedValue from "../../hooks/useDebouncedValue";
import "./AdminSessions.css";

const PAGE_SIZE = 15;

const AdminSessions = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user: currentUser } = useAuth();
  const canManageUsers = hasAdminPermission(currentUser, "manage_users");
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "all");
  const [search, setSearch] = useState("");
  const [conceptFilter, setConceptFilter] = useState("all");
  const [sortMode, setSortMode] = useState("newest");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [page, setPage] = useState(0);
  const [meta, setMeta] = useState({ limit: PAGE_SIZE, offset: 0, count: 0, hasMore: false });
  const debouncedSearch = useDebouncedValue(search, 300);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(page * PAGE_SIZE),
        sort: sortMode,
      });
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (conceptFilter !== "all") params.set("concept", conceptFilter);
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());

      const response = await api.get(`/api/admin/sessions?${params.toString()}`);
      setSessions(response.data.data || []);
      setMeta(response.data.meta || { limit: PAGE_SIZE, offset: page * PAGE_SIZE, count: 0, hasMore: false });
      setLastUpdated(new Date());
    } catch (err) {
      setError("Failed to load sessions.");
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [conceptFilter, debouncedSearch, page, sortMode, statusFilter]);

  useEffect(() => {
    setPage(0);
  }, [conceptFilter, debouncedSearch, sortMode, statusFilter]);

  useEffect(() => {
    if (canManageUsers) fetchSessions();
  }, [canManageUsers, fetchSessions]);

  const getSessionAgeMinutes = (createdAt) =>
    Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));

  const getSessionAge = (createdAt) => {
    const age = getSessionAgeMinutes(createdAt);
    if (age < 1) return "Just now";
    if (age < 60) return `${age}m ago`;
    return `${Math.floor(age / 60)}h ago`;
  };

  const getAttentionSignals = (session) => {
    if (session.status !== "active") return [];

    const age = getSessionAgeMinutes(session.created_at);
    const completedRounds = Number(session.completed_rounds || 0);
    const lives = [Number(session.player1_lives ?? 0), Number(session.player2_lives ?? 0)];
    const signals = [];

    if (age >= 20) signals.push("Long running");
    if (age >= 10 && completedRounds === 0) signals.push("No rounds done");
    if (lives.some((life) => life === 0)) signals.push("Player out");
    else if (lives.some((life) => life <= 1)) signals.push("Low lives");

    return signals;
  };

  const conceptOptions = useMemo(() => {
    const concepts = sessions
      .map((session) => session.concept_name)
      .filter(Boolean)
      .filter((concept, index, all) => all.indexOf(concept) === index)
      .sort((a, b) => a.localeCompare(b));
    return concepts;
  }, [sessions]);

  const summary = useMemo(() => {
    const today = new Date().toDateString();
    const completedSessions = sessions.filter((session) => session.status === "completed");
    const activeSessions = sessions.filter((session) => session.status === "active");
    const completedToday = completedSessions.filter(
      (session) => new Date(session.created_at).toDateString() === today,
    ).length;
    const avgCompletedRounds = completedSessions.length
      ? completedSessions.reduce(
          (total, session) => total + Number(session.completed_rounds || 0),
          0,
        ) / completedSessions.length
      : 0;

    return {
      active: activeSessions.length,
      completedToday,
      attention: sessions.filter((session) => getAttentionSignals(session).length > 0).length,
      avgCompletedRounds: avgCompletedRounds.toFixed(1),
    };
  }, [sessions]);

  const getRoundPercent = (session) => {
    const total = Number(session.total_rounds || 0);
    if (!total) return 0;
    return Math.min(100, Math.round((Number(session.completed_rounds || 0) / total) * 100));
  };

  const renderLifeBadge = (value, label) => {
    const life = Number(value ?? 0);
    const className =
      life === 0 ? "life-badge empty" : life <= 1 ? "life-badge low" : "life-badge";

    return (
      <span className={className}>
        {label} {life}
      </span>
    );
  };

  if (!canManageUsers) {
    return (
      <AdminAccessDenied message="Your role does not include session monitoring access." />
    );
  }

  if (loading && !hasLoaded) {
    return (
      <div className="admin-sessions admin-page-loading">
        <h1>Sessions</h1>
        <LoadingSkeleton variant="page" rows={4} />
      </div>
    );
  }

  return (
    <div className="admin-sessions">
      <div className="page-header">
        <div>
          <span className="admin-kicker">Match Operations</span>
          <h1>Sessions</h1>
          <p>Monitor active matches, completed rounds, and session health.</p>
        </div>
        <div className="sessions-header-actions admin-page-actions">
          <span className="admin-meta-text">
            {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : "Not refreshed yet"}
          </span>
          <button className="admin-refresh-btn" onClick={fetchSessions}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}

      <div className="sessions-summary-grid admin-summary-grid">
        <div className="sessions-summary-card admin-summary-card">
          <span>Active Shown</span>
          <strong>{summary.active}</strong>
        </div>
        <div className="sessions-summary-card admin-summary-card">
          <span>Completed Today Shown</span>
          <strong>{summary.completedToday}</strong>
        </div>
        <div className="sessions-summary-card admin-summary-card attention">
          <span>Attention Shown</span>
          <strong>{summary.attention}</strong>
        </div>
        <div className="sessions-summary-card admin-summary-card">
          <span>Avg Completed Rounds</span>
          <strong>{summary.avgCompletedRounds}</strong>
        </div>
      </div>

      <div className="sessions-controls admin-filter-toolbar">
        <div className="filter-tabs">
          {["all", "active", "completed"].map((f) => (
            <button
              key={f}
              className={`filter-tab ${statusFilter === f ? "active" : ""}`}
              onClick={() => setStatusFilter(f)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <label className="admin-search-wrap">
          <Search size={15} />
          <input
            className="admin-search-input"
            type="search"
            value={search}
            placeholder="Search player or #ID"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          className="admin-select"
          value={conceptFilter}
          onChange={(event) => setConceptFilter(event.target.value)}
        >
          <option value="all">All concepts</option>
          {conceptOptions.map((concept) => (
            <option key={concept} value={concept}>
              {concept}
            </option>
          ))}
        </select>
        <select
          className="admin-select"
          value={sortMode}
          onChange={(event) => setSortMode(event.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="damaged">Most damaged lives</option>
          <option value="rounds">Most rounds completed</option>
        </select>
      </div>

      {sessions.length === 0 ? (
        <div className="admin-empty-state">
          <strong>No sessions found</strong>
          <span>Try changing the search, concept, or status filter.</span>
        </div>
      ) : (
        <div className={`sessions-table-wrapper admin-table-shell ${loading ? "is-updating" : ""}`}>
          <table className="sessions-table admin-monitoring-table admin-data-table">
            <thead>
              <tr>
                <th className="session-id-column">ID</th>
                <th className="matchup-column">Matchup</th>
                <th className="lives-column">Lives</th>
                <th className="progress-column">Progress</th>
                <th className="concept-column">Concept</th>
                <th className="status-column">Status</th>
                <th className="age-column">Age</th>
                <th className="actions-column">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const signals = getAttentionSignals(s);
                const roundPercent = getRoundPercent(s);

                return (
                <tr key={s.session_id} className={signals.length ? "needs-attention" : ""}>
                  <td className="session-id" data-label="ID">#{s.session_id}</td>
                  <td className="matchup-cell" data-label="Matchup">
                    <div className="session-matchup">
                      <span className="player-name">{s.player1_name}</span>
                      <span className="vs-text">vs</span>
                      <span className="player-name">{s.player2_name}</span>
                    </div>
                    {signals.length > 0 && (
                      <div className="attention-chips">
                        {signals.slice(0, 2).map((signal) => (
                          <span key={signal} className="attention-chip">
                            {signal}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="lives-cell" data-label="Lives">
                    <div className="lives-stack">
                      {renderLifeBadge(s.player1_lives, "P1")}
                      {renderLifeBadge(s.player2_lives, "P2")}
                    </div>
                  </td>
                  <td className="progress-cell" data-label="Progress">
                    <div className="round-progress">
                      <span>
                        {s.completed_rounds}/{s.total_rounds}
                      </span>
                      <div className="round-progress-track">
                        <div
                          className="round-progress-fill"
                          style={{ width: `${roundPercent}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="concept-cell" data-label="Concept">{s.concept_name || "—"}</td>
                  <td className="status-cell" data-label="Status">
                    <span className={`session-status status-${s.status}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="session-age" data-label="Age">{getSessionAge(s.created_at)}</td>
                  <td className="actions-cell" data-label="Actions">
                    <button
                      className="admin-action-btn admin-action-btn-view"
                      onClick={() =>
                        navigate(`/admin/sessions/${s.session_id}`)
                      }
                    >
                      <Eye size={14} />
                      View
                    </button>
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AdminPagination
        label="Sessions"
        page={page}
        pageSize={PAGE_SIZE}
        count={sessions.length}
        hasMore={Boolean(meta.hasMore)}
        loading={loading}
        onPrevious={() => setPage((current) => Math.max(0, current - 1))}
        onNext={() => setPage((current) => current + 1)}
      />
    </div>
  );
};

export default AdminSessions;

