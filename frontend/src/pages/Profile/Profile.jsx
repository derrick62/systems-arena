import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpenCheck,
  KeyRound,
  Shield,
  ShieldCheck,
  Swords,
  Target,
  Zap,
} from "lucide-react";
import Header from "../../components/Header/Header";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import { normalizeProgression } from "../../utils/progression";
import "./Profile.css";

const ELO_TIERS = [
  { name: "Bronze", minElo: 0 },
  { name: "Silver", minElo: 900 },
  { name: "Gold", minElo: 1800 },
  { name: "Platinum", minElo: 2700 },
];

const getTierName = (elo = 1200) => {
  return ELO_TIERS.reduce(
    (current, tier) => (elo >= tier.minElo ? tier : current),
    ELO_TIERS[0],
  ).name;
};

const getApiPayload = (response) => response?.data?.data || response?.data || {};

const formatDuration = (seconds = 0) => {
  const value = Number(seconds || 0);
  if (value < 60) return `${value}s`;
  if (value < 3600) return `${Math.round(value / 60)}m`;
  return `${(value / 3600).toFixed(1)}h`;
};

const formatEventType = (eventType = "") =>
  String(eventType)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

/**
 * Player profile owns history and account identity so the dashboard can stay
 * focused on the user's next action. Admins can still access this page when
 * they want to experience the product as a learner/competitor.
 */
const Profile = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      setError("");
      try {
        try {
          const response = await api.getDeduped("/api/dashboard/summary");
          setProgress(getApiPayload(response));
          return;
        } catch (summaryError) {
          const response = await api.get("/api/auth/progress");
          setProgress(getApiPayload(response));
        }
      } catch (err) {
        setError("Failed to load profile data.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const stats = progress || {};
  const practice = stats.practice || {};
  const matchHistory = stats.matchHistory || [];
  const achievements = stats.achievements || [];
  const winRate =
    stats.totalMatches > 0 ? Math.round((stats.wins / stats.totalMatches) * 100) : 0;
  const tierName = getTierName(stats.elo || 1200);
  const recentMatches = matchHistory.slice(0, 5);
  const progression = normalizeProgression(stats.progression, stats.total_xp || 0);
  const nextMilestone = `${progression.xpRemaining} XP to Level ${progression.level + 1}`;
  const consistencyLabel =
    stats.current_streak > 0
      ? `${stats.current_streak} day learning streak`
      : "Start a learning streak";
  const strongestSignal =
    practice.conceptsCompleted > 0
      ? `${practice.conceptsCompleted} concept${practice.conceptsCompleted === 1 ? "" : "s"} mastered`
      : practice.solved > 0
        ? `${practice.solved} practice solve${practice.solved === 1 ? "" : "s"} recorded`
        : "Build your first practice signal";
  const recentAchievement = achievements[0] || null;
  const nextAction = stats.nextAction || null;
  const continueRoute = nextAction?.route || "/practice";
  const continueLabel = nextAction?.label || "Continue Practice";
  const learnerProgress = stats.learnerProgress || {};
  const learnerActivity = learnerProgress.activity || {};
  const conceptProgressItems = learnerProgress.concepts || [];
  const activeConcepts = conceptProgressItems.filter((concept) => concept.attempted > 0);
  const visibleConcepts = activeConcepts.length > 0
    ? activeConcepts.slice(0, 5)
    : conceptProgressItems.slice(0, 5);
  const recentActivity = learnerActivity.recent || [];

  return (
    <div className="profile-page product-page-shell">
      <Header title="Live Code Arena" />
      <main className="profile-container product-container product-stack">
        {loading ? (
          <LoadingSkeleton variant="page" rows={4} />
        ) : error ? (
          <ErrorMessage message={error} type="error" onDismiss={() => setError("")} />
        ) : (
          <>
            <section className="profile-identity learner-mission-panel">
              <div className="profile-avatar">
                {String(user?.username || "P").slice(0, 1).toUpperCase()}
              </div>
              <div className="profile-identity-copy">
                <span className="profile-kicker">Player Profile</span>
                <h1>{user?.username || "Player"}</h1>
                <p>{user?.email || "No email saved"}</p>
                <div className="profile-chip-row">
                  <span>{user?.is_admin ? "Admin" : "Player"}</span>
                  <span>{progression.title}</span>
                  <span>{tierName}</span>
                  <span>{winRate || 0}% win rate</span>
                </div>
              </div>
              <div className="profile-actions">
                {user?.is_admin && (
                  <button className="btn btn-secondary" onClick={() => navigate("/admin")}>
                    <Shield size={16} />
                    Admin Console
                  </button>
                )}
                <button className="btn btn-primary" onClick={() => navigate(continueRoute)}>
                  <BookOpenCheck size={16} />
                  {continueLabel}
                </button>
              </div>
            </section>

            <div className="profile-overview-grid">
              <section className="profile-level-card">
                <div className="profile-level-title">
                  <span className="profile-kicker">Developer Identity</span>
                  <h2>{progression.title}</h2>
                  <p>Level {progression.level}</p>
                </div>
                <div className="profile-level-meter" aria-label="Player level progress">
                  <div className="profile-level-meter-head">
                    <span>{progression.totalXp} XP</span>
                    <strong>{progression.progressPercent}%</strong>
                  </div>
                  <div className="profile-level-track">
                    <div
                      className="profile-level-fill"
                      style={{ width: `${progression.progressPercent}%` }}
                    />
                  </div>
                  <small>{progression.xpRemaining} XP to Level {progression.level + 1}</small>
                </div>
                <div className="profile-level-icon" aria-hidden="true">
                  <Zap size={20} />
                </div>
              </section>

              <section className="profile-growth-record-card">
                <div className="profile-card-header">
                  <div>
                    <span className="profile-kicker">Growth Record</span>
                    <h2>Your training story</h2>
                  </div>
                  <Target size={20} aria-hidden="true" />
                </div>
                <div className="profile-record-grid">
                  <article>
                    <span>Learning signal</span>
                    <strong>{strongestSignal}</strong>
                    <p>{practice.solved || 0} solved, {practice.skipped || 0} skipped</p>
                  </article>
                  <article>
                    <span>Arena record</span>
                    <strong>{stats.wins || 0}W / {stats.losses || 0}L</strong>
                    <p>{tierName} · {stats.elo || 1200} ELO · {winRate || 0}% win rate</p>
                  </article>
                  <article>
                    <span>Consistency</span>
                    <strong>{consistencyLabel}</strong>
                    <p>Best streak: {stats.longest_streak || 0} days</p>
                  </article>
                  <article>
                    <span>Latest milestone</span>
                    <strong>{recentAchievement?.title || "No badge yet"}</strong>
                    <p>{recentAchievement?.description || nextMilestone}</p>
                  </article>
                </div>
              </section>
            </div>

            <section className="profile-progress-overview">
              <div className="profile-card-header">
                <div>
                  <span className="profile-kicker">Learning Record</span>
                  <h2>Recent practice and concept progress</h2>
                </div>
                <ShieldCheck size={20} aria-hidden="true" />
              </div>

              <div className="profile-progress-metrics">
                <span>
                  <b>{learnerActivity.activeDays14d || 0}</b>
                  Active days, 14d
                </span>
                <span>
                  <b>{formatDuration(learnerActivity.activeSecondsTotal || 0)}</b>
                  Total active time
                </span>
                <span>
                  <b>{learnerActivity.events14d || 0}</b>
                  Learning events, 14d
                </span>
              </div>

              <div className="profile-progress-grid">
                <div className="profile-concept-progress-list">
                  {visibleConcepts.length === 0 ? (
                    <p className="profile-empty learner-empty-state">Start practice to build your first concept signal.</p>
                  ) : (
                    visibleConcepts.map((concept) => (
                      <button
                        key={concept.conceptId}
                        type="button"
                        className="profile-concept-progress-row"
                        onClick={() => navigate(`/practice/${concept.conceptId}`)}
                      >
                        <span>
                          <strong>{concept.name}</strong>
                          <small>
                            {concept.solved}/{concept.totalPracticeProblems} solved
                            {concept.recoveryCount > 0 ? ` - ${concept.recoveryCount} to revisit` : ""}
                          </small>
                        </span>
                        <b>{concept.readinessPercent}%</b>
                        <div className="profile-concept-progress-track" aria-hidden="true">
                          <i style={{ width: `${concept.readinessPercent}%` }} />
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div className="profile-recent-learning-list">
                  {recentActivity.length === 0 ? (
                    <p className="profile-empty learner-empty-state">No recent learning activity yet.</p>
                  ) : (
                    recentActivity.slice(0, 5).map((event) => (
                      <div key={event.eventId} className="profile-recent-learning-row">
                        <strong>{formatEventType(event.eventType)}</strong>
                        <span>
                          {event.context || event.entityType || "Activity"}
                          {event.durationSeconds ? ` - ${formatDuration(event.durationSeconds)}` : ""}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>

            <section className="profile-two-column">
              <div className="profile-card">
                <div className="profile-card-header">
                  <div>
                    <span className="profile-kicker">Achievements</span>
                    <h2>Milestones unlocked</h2>
                  </div>
                  <span className="profile-achievement-count">
                    {achievements.length} earned
                  </span>
                </div>
                {achievements.length === 0 ? (
                  <p className="profile-empty learner-empty-state">
                    Your first badges unlock from practice solves, concept mastery, and arena results.
                  </p>
                ) : (
                  <div className="profile-achievement-grid profile-achievement-grid-compact">
                    {achievements.slice(0, 4).map((achievement) => (
                      <article
                        key={achievement.achievementId || achievement.eventKey}
                        className={`profile-achievement profile-achievement-${achievement.tier || "milestone"}`}
                      >
                        <span>{achievement.tier || "milestone"}</span>
                        <strong>{achievement.title}</strong>
                        <p>{achievement.description}</p>
                        <small>+{achievement.xpAmount || 0} XP</small>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="profile-card">
                <div className="profile-card-header">
                  <div>
                    <span className="profile-kicker">Match Record</span>
                    <h2>Recent matches</h2>
                  </div>
                  <button className="btn btn-primary" onClick={() => navigate("/lobby")}>
                    <Swords size={16} />
                    Compete
                  </button>
                </div>
                {recentMatches.length === 0 ? (
                  <p className="profile-empty learner-empty-state">No matches played yet.</p>
                ) : (
                  <div className="profile-match-list">
                    {recentMatches.map((match) => {
                      const opponent =
                        match.player1_name === user?.username
                          ? match.player2_name
                          : match.player1_name || "Opponent";

                      return (
                      <div key={match.session_id} className="profile-match-row">
                        <span>
                          <strong>{opponent}</strong>
                          <small>{new Date(match.created_at).toLocaleDateString()}</small>
                        </span>
                        <b className={`profile-result-chip result-${match.result || "draw"}`}>
                          {match.result || "match"}
                        </b>
                      </div>
                    )})}
                  </div>
                )}
              </div>
            </section>

            <section className="profile-security-card learner-callout">
              <div>
                <span className="profile-kicker">Account Trust</span>
                <h2>Security, privacy, and account controls</h2>
                <p>Manage password, email, username, data export, privacy preferences, sessions, and account lifecycle.</p>
              </div>
              <button className="btn btn-secondary" onClick={() => navigate("/profile/security")}>
                <KeyRound size={16} />
                Account Settings
              </button>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default Profile;
