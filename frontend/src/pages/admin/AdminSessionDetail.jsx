/**
 * AdminSessionDetail.jsx - Session Detail Page
 * --------------------------------------------
 * View full session breakdown: rounds, submissions, and force-end option.
 */

import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../services/api";
import { withAdminStepUp, adminStepUpConfig } from "../../services/adminStepUp";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import ConfirmModal from "../../components/ConfirmModal";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { hasAdminPermission } from "../../utils/adminPermissions";
import { getErrorMessage } from "../../utils/errorHandling";
import "./AdminSessionDetail.css";

const AdminSessionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageUsers = hasAdminPermission(user, "manage_users");
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ending, setEnding] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    if (canManageUsers) fetchSession();
  }, [id, canManageUsers]);

  const fetchSession = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/api/admin/sessions/${id}`);
      setSession(response.data.data);
      setLastUpdated(new Date());
    } catch (err) {
      setError("Failed to load session.");
    } finally {
      setLoading(false);
    }
  };

  const handleForceEnd = async () => {
    if (!canManageUsers) return;
    setShowEndConfirm(true);
  };

  const confirmForceEnd = async () => {
    if (!canManageUsers) return;
    setShowEndConfirm(false);
    setEnding(true);
    try {
      await withAdminStepUp(
        (token) => api.post(
          `/api/admin/sessions/${id}/end`,
          {},
          adminStepUpConfig(token),
        ),
        `Force-end session #${id}.`,
      );
      fetchSession();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to end session."));
    } finally {
      setEnding(false);
    }
  };

  const getSubmissionSummary = (round) => {
    const submissions = round.submissions || [];
    const correct = submissions.filter((sub) => sub.result === "correct").length;
    const wrong = submissions.filter((sub) => sub.result === "wrong").length;
    const errors = submissions.filter((sub) =>
      ["runtime_error", "syntax_error", "compilation_error", "error"].includes(sub.result),
    ).length;

    return {
      total: submissions.length,
      correct,
      wrong,
      errors,
    };
  };

  const getRoundSignals = (round) => {
    const summary = getSubmissionSummary(round);
    const signals = [];

    if (summary.total === 0) signals.push("No submissions");
    if (summary.errors > 0) signals.push(`${summary.errors} errors`);
    if (summary.wrong > 0) signals.push(`${summary.wrong} wrong`);
    if (round.winner_id) signals.push("Resolved");

    return signals;
  };

  const getWinnerName = () => {
    if (!session.winner_id) return null;
    return session.winner_id === session.player1_id
      ? session.player1_name
      : session.player2_name;
  };

  const renderLifeBadge = (value, label) => {
    const life = Number(value ?? 0);
    const className =
      life === 0 ? "detail-life-badge empty" : life <= 1 ? "detail-life-badge low" : "detail-life-badge";

    return (
      <span className={className}>
        {label} {life}
      </span>
    );
  };

  if (!canManageUsers) {
    return (
      <AdminAccessDenied message="Your role does not include session detail access." />
    );
  }

  if (loading)
    return (
      <div className="admin-session-detail">
        <LoadingSkeleton variant="card" lines={6} />
      </div>
    );

  if (!session)
    return (
      <div className="admin-session-detail">
        <ErrorMessage message="Session not found." />
      </div>
    );

  return (
    <div className="admin-session-detail">
      <button className="admin-nav-btn admin-back-btn" onClick={() => navigate("/admin/sessions")}>
        Back to Sessions
      </button>

      <div className="session-detail-header">
        <div>
          <span className="admin-kicker">Session Detail</span>
          <h1>Session #{session.session_id}</h1>
          <p>
            {lastUpdated
              ? `Last updated ${lastUpdated.toLocaleTimeString()}`
              : "Session detail"}
          </p>
        </div>
        <div className="session-detail-actions">
          <span className={`session-status-badge status-${session.status}`}>
            {session.status}
          </span>
          <button className="admin-refresh-btn" onClick={fetchSession} disabled={loading}>
            Refresh
          </button>
        </div>
      </div>

      <div className="session-match-card">
        <div className="match-player">
          <span className="match-player-label">Player 1</span>
          <strong>{session.player1_name}</strong>
          {renderLifeBadge(session.player1_lives, "Lives")}
        </div>
        <span className="match-versus">vs</span>
        <div className="match-player">
          <span className="match-player-label">Player 2</span>
          <strong>{session.player2_name}</strong>
          {renderLifeBadge(session.player2_lives, "Lives")}
        </div>
        <div className="match-outcome">
          <span>Outcome</span>
          <strong>{getWinnerName() || (session.status === "active" ? "In progress" : "No winner")}</strong>
        </div>
      </div>

      <div className="session-meta">
        <div className="meta-card">
          <span className="meta-label">Players</span>
          <span className="meta-value">
            {session.player1_name} vs {session.player2_name}
          </span>
        </div>
        <div className="meta-card">
          <span className="meta-label">Lives</span>
          <span className="meta-value">
            ❤️{session.player1_lives} / ❤️{session.player2_lives}
          </span>
        </div>
        <div className="meta-card">
          <span className="meta-label">Concept</span>
          <span className="meta-value">{session.concept_name || "—"}</span>
        </div>
        <div className="meta-card">
          <span className="meta-label">Created</span>
          <span className="meta-value">
            {new Date(session.created_at).toLocaleString()}
          </span>
        </div>
        {session.winner_id && (
          <div className="meta-card">
            <span className="meta-label">Winner</span>
            <span className="meta-value">{getWinnerName()}</span>
          </div>
        )}
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}

      {/* Rounds */}
      <h3 className="section-title">Rounds ({session.rounds?.length || 0})</h3>
      <div className="round-timeline">
        {session.rounds?.map((round) => {
          const summary = getSubmissionSummary(round);
          const signals = getRoundSignals(round);

          return (
            <div key={round.round_id} className="timeline-round">
              <div className="timeline-marker" />
              <div className="round-card">
                <div className="round-card-header">
                  <div>
                    <span className="round-number">Round {round.round_number}</span>
                    <p className="round-problem">{round.problem_title}</p>
                  </div>
                  <div className="round-badges">
                    <span
                      className={`difficulty-tag difficulty-${round.difficulty?.toLowerCase()}`}
                    >
                      {round.difficulty}
                    </span>
                    <span
                      className={`round-status-badge ${round.winner_id ? "status-done" : "status-pending"}`}
                    >
                      {round.winner_id ? `Won by ${round.winner_name}` : round.status}
                    </span>
                  </div>
                </div>

                <div className="round-summary">
                  <span>{summary.total} attempts</span>
                  <span>{summary.correct} correct</span>
                  <span>{summary.wrong} wrong</span>
                  <span>{summary.errors} errors</span>
                </div>

                {signals.length > 0 && (
                  <div className="round-signals">
                    {signals.map((signal) => (
                      <span key={signal}>{signal}</span>
                    ))}
                  </div>
                )}

                {round.submissions?.length > 0 && (
                  <div className="submissions-list">
                    {round.submissions.map((sub) => (
                      <details key={sub.submission_id} className="submission-row">
                        <summary>
                          <span className="sub-user">{sub.username}</span>
                          <span className={`sub-result sub-${sub.result}`}>
                            {sub.result}
                          </span>
                          <span className="sub-time">
                            {new Date(sub.submitted_at).toLocaleTimeString()}
                          </span>
                        </summary>
                        <div className="submission-detail">
                          <span>Submission #{sub.submission_id}</span>
                          <span>User #{sub.user_id}</span>
                        </div>
                      </details>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {(!session.rounds || session.rounds.length === 0) && (
        <p className="empty-text">No rounds found.</p>
      )}

      {session.status === "active" && (
        <div className="danger-zone">
          <div>
            <span className="admin-kicker">Danger Zone</span>
            <h3>Force End Session</h3>
            <p>
              Ends the active match immediately. The player with more lives will be marked
              as the winner.
            </p>
          </div>
          <button className="danger-zone-btn" onClick={handleForceEnd} disabled={ending}>
            {ending ? "Ending..." : "Force End"}
          </button>
        </div>
      )}

      <ConfirmModal
        open={showEndConfirm}
        title="Force End Session"
        message="Force-end this session? The player with more lives will win."
        confirmLabel="Force End"
        variant="danger"
        loading={ending}
        onConfirm={confirmForceEnd}
        onCancel={() => setShowEndConfirm(false)}
      />
    </div>
  );
};

export default AdminSessionDetail;
