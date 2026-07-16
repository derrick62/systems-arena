/**
 * MatchResult.jsx - Match Outcome Page
 * -------------------------------------
 * Displays the final result of a completed match with:
 *   - Result animation (win/loss/draw)
 *   - Contextual message
 *   - Quick actions: Return to Dashboard or Play Again
 *   - History replacement so browser back button goes to dashboard
 *
 * @module pages/MatchResult
 */

import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import {
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  Handshake,
  RotateCcw,
  ShieldX,
  Swords,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";
import RewardSummary from "../../components/RewardSummary";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import { getErrorMessage } from "../../utils/errorHandling";
import "./MatchResult.css";

const fallbackReflection = {
  concept: "Arena",
  totals: { rounds: 0, cleanSolves: 0, wins: 0, losses: 0, missed: 0 },
  rounds: [],
  focus: "Review the result, then choose whether to practice or play again.",
};

const normalizeReviewReflection = (review) => {
  if (!review) return null;
  return {
    concept: review.concept || "Arena",
    conceptId: review.conceptId || null,
    totals: review.totals || fallbackReflection.totals,
    rounds: Array.isArray(review.rounds) ? review.rounds : [],
    focus: review.focus || fallbackReflection.focus,
    recommendedPractice: review.recommendedPractice || null,
    nextAction: review.nextAction || null,
  };
};

const getRoundOutcome = (result) => {
  switch (result) {
    case "won":
      return "Won";
    case "lost":
      return "Lost";
    case "pending":
      return "Pending";
    default:
      return "Missed";
  }
};

/**
 * MatchResult Component
 * ---------------------
 *
 * @returns {JSX.Element} Match result page
 */
const MatchResult = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const { user } = useAuth();

  // Extract result data from navigation state, with safe defaults
  const {
    result = "Lost",
    message = "Better luck next time.",
    rewards = [],
    reflection = null,
    sessionId: stateSessionId = null,
  } = location.state || {};
  const sessionId = params.sessionId || stateSessionId;
  const [review, setReview] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(Boolean(sessionId));
  const [reviewError, setReviewError] = useState("");

  // ✅ Replace the current history entry so the browser back button
  // goes to the dashboard instead of returning to a completed arena.
  // This prevents users from seeing a stale "Loading arena..." screen
  // or a brief flash of the match that just ended.
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  useEffect(() => {
    let mounted = true;

    if (!sessionId) {
      setReviewLoading(false);
      return () => {
        mounted = false;
      };
    }

    setReviewLoading(true);
    setReviewError("");

    api
      .get(`/api/match/${sessionId}/review`)
      .then((response) => {
        if (!mounted) return;
        setReview(response.data?.data || null);
      })
      .catch((error) => {
        if (!mounted) return;
        setReviewError(
          getErrorMessage(error, "Could not load the saved match review."),
        );
      })
      .finally(() => {
        if (mounted) setReviewLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [sessionId]);

  const config = {
    Won: {
      icon: Trophy,
      title: "Victory!",
      colorClass: "result-won",
      bgClass: "bg-won",
    },
    Lost: {
      icon: ShieldX,
      title: "Defeat",
      colorClass: "result-lost",
      bgClass: "bg-lost",
    },
    Draw: {
      icon: Handshake,
      title: "Draw!",
      colorClass: "result-draw",
      bgClass: "bg-draw",
    },
  };

  const displayResult = review?.result || result;
  const displayMessage = review?.message || message;
  const { icon: ResultIcon, title, colorClass, bgClass } =
    config[displayResult] || config.Lost;
  const reflectionData = useMemo(
    () => normalizeReviewReflection(review) || reflection || fallbackReflection,
    [review, reflection],
  );
  const totals = reflectionData.totals || {};
  const rounds = reflectionData.rounds || [];
  const recommendedPractice = reflectionData.recommendedPractice;
  const nextAction = reflectionData.nextAction;
  const practiceTarget =
    nextAction?.label ||
    recommendedPractice?.label ||
    (reflectionData.concept && reflectionData.concept !== "Arena"
      ? `Practice ${reflectionData.concept}`
      : "Practice");

  const goToDashboard = () => navigate("/dashboard", { replace: true });
  const playAgain = () => navigate("/lobby", { replace: true });
  const goToPractice = () =>
    navigate(nextAction?.route || recommendedPractice?.route || "/practice", { replace: true });

  return (
    <div className={`result-page ${bgClass}`}>
      <main className="result-shell">
        <section className="result-card result-outcome-card">
          <span className={`result-icon ${colorClass}`} aria-hidden="true">
            <ResultIcon size={34} />
          </span>

          <span className="result-kicker">Match Complete</span>
          <h1 className={`result-title ${colorClass}`}>{title}</h1>
          <p className="result-message">{displayMessage}</p>

          <RewardSummary rewards={rewards} userId={user?.user_id} />

          <div className="result-actions">
            <button
              className="btn btn-primary"
              onClick={goToPractice}
              aria-label="Go to practice mode"
            >
              <BookOpenCheck size={16} />
              {practiceTarget}
            </button>
            <button
              className="btn btn-secondary"
              onClick={playAgain}
              aria-label="Play another match"
            >
              <RotateCcw size={16} />
              Play Again
            </button>
            <button
              className="btn btn-secondary"
              onClick={goToDashboard}
              aria-label="Return to dashboard"
            >
              <BarChart3 size={16} />
              Dashboard
            </button>
          </div>
        </section>

        <section className="result-card result-reflection-card">
          <div className="reflection-heading">
            <span className="result-kicker">Match Reflection</span>
            <h2>{reflectionData.concept || "Arena"} pressure test</h2>
            <p>{reflectionData.focus}</p>
          </div>

          {reviewLoading && (
            <div className="reflection-status">
              Loading saved match review...
            </div>
          )}

          {!reviewLoading && reviewError && (
            <div className="reflection-status reflection-status-warning">
              {reviewError} Showing the available match summary.
            </div>
          )}

          <div className="reflection-stats">
            <span>
              <b>{totals.rounds || rounds.length || 0}</b>
              Rounds
            </span>
            <span>
              <b>{totals.cleanSolves || 0}</b>
              Clean solves
            </span>
            <span>
              <b>{totals.missed || 0}</b>
              Missed
            </span>
          </div>

          <div className="reflection-next-step">
            <Target size={16} />
            <div>
              <strong>Recommended next move</strong>
              <span>{nextAction?.reason || reflectionData.focus}</span>
            </div>
          </div>

          <div className="round-review-list">
            {rounds.length === 0 ? (
              <p className="round-review-empty">
                Round-level detail was not available for this completed match.
              </p>
            ) : (
              rounds.map((round, index) => {
                const RoundIcon = round.result === "won" ? CheckCircle2 : XCircle;

                return (
                  <article
                    key={`${round.roundNumber || index}-${round.problemTitle}`}
                    className={`round-review-item round-${round.result}`}
                  >
                    <span className="round-review-icon">
                      <RoundIcon size={15} />
                    </span>
                    <div>
                      <strong>
                        Round {round.roundNumber || index + 1}: {round.problemTitle}
                      </strong>
                      <small>{round.note}</small>
                    </div>
                    <span className="round-review-outcome">
                      {getRoundOutcome(round.result)}
                    </span>
                  </article>
                );
              })
            )}
          </div>

          <div className="reflection-transfer">
            <Swords size={16} />
            <span>
              Arena should sharpen learning. Use this result to decide whether
              to replay, slow down in practice, or review the concept.
            </span>
          </div>
        </section>
      </main>
    </div>
  );
};

export default MatchResult;
