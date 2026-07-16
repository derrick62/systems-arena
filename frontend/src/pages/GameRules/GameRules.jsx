import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  BookOpenCheck,
  Clock3,
  Code2,
  Flag,
  Gauge,
  Medal,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import Header from "../../components/Header/Header";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import "./GameRules.css";

const ruleHighlights = [
  {
    icon: BookOpenCheck,
    title: "Practice builds readiness",
    text: "Solve concept problems in order, recover skipped work, and use the dashboard to know what to sharpen next.",
  },
  {
    icon: Swords,
    title: "Arena tests pressure",
    text: "Both players face the same server-selected problem in timed rounds with lives on the line.",
  },
  {
    icon: Code2,
    title: "Run is practice, Submit is official",
    text: "You can preview code during coding time, but each arena player gets one official submit per round.",
  },
  {
    icon: Trophy,
    title: "Win rounds, protect lives",
    text: "A correct official submit wins the round. Wrong attempts, timeouts, and double misses cost lives.",
  },
];

const arenaRules = [
  "Default matches use 5 rounds and 3 lives per player.",
  "Each round starts with a reading phase, then opens for coding.",
  "Submissions are blocked during reading time and after a round ends.",
  "If both players submit wrong, both lose a life and the round ends.",
  "If time expires with no winner, both players lose a life.",
  "If all rounds finish, the player with more lives wins. Equal lives means a draw.",
];

const resultRows = [
  ["Correct", "Your solution passed the required tests."],
  ["Wrong Answer", "Your output did not match the expected output."],
  ["Syntax Error", "Your code did not compile."],
  ["Runtime Error", "Your code crashed while running."],
  ["Time Limit Exceeded", "Your code took too long."],
];

const rewardRows = [
  ["XP", "Learning and growth progress from practice, wins, participation, and achievements."],
  ["ELO", "Competitive skill rating. It changes only after competitive matches."],
  ["Points", "Performance evidence for solves and round scoring."],
  ["Achievements", "One-time milestones for first solves, concept mastery, arena play, and arena wins."],
];

const bestFlow = [
  "Start on your dashboard.",
  "Follow the current mission.",
  "Practice weak concepts.",
  "Enter Arena when readiness improves.",
  "Review your profile and repeat.",
];

const getReturnPath = (location, user) => {
  const from = location.state?.from;
  if (from && from !== "/game-rules") return from;
  return user?.is_admin ? "/admin" : "/dashboard";
};

const GameRules = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const onboardingComplete = Boolean(user?.onboarding_complete && user?.terms_accepted);
  const returnPath = useMemo(() => getReturnPath(location, user), [location, user]);

  const handleContinue = async () => {
    setSaving(true);
    setError("");

    try {
      const response = await api.patch("/api/auth/onboarding", {
        onboardingCompleted: true,
        termsAccepted: true,
      });
      const nextUser = response.data?.user;
      if (nextUser) updateUser(nextUser);
      navigate(user?.is_admin ? "/admin" : "/dashboard", { replace: true });
    } catch (err) {
      setError("We could not save your acknowledgement. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleReferenceExit = () => {
    navigate(returnPath);
  };

  return (
    <div className="game-rules-page product-page-shell">
      <Header title="Game Rules" />

      <main className="game-rules-shell product-container product-stack">
        <section className="game-rules-hero learner-mission-panel">
          <div>
            <span className="game-rules-kicker product-kicker">
              {onboardingComplete ? "Reference" : "Start here"}
            </span>
            <h1>{onboardingComplete ? "Rules reference" : "Start with the right loop"}</h1>
            <p>
              Practice builds your C++ foundation. Arena tests that foundation under
              time pressure. These are the rules that keep both loops clear and fair.
            </p>
          </div>
          <div className="game-rules-hero-panel" aria-label="Core match rules">
            <span>Default Arena</span>
            <strong>5 rounds</strong>
            <small>3 lives · C++ only · one official submit per round</small>
          </div>
        </section>

        <section className="game-rules-highlight-grid product-compact-grid is-four" aria-label="Important rules">
          {ruleHighlights.map((rule) => {
            const Icon = rule.icon;
            return (
              <article key={rule.title} className="game-rules-highlight">
                <Icon size={22} aria-hidden="true" />
                <strong>{rule.title}</strong>
                <p>{rule.text}</p>
              </article>
            );
          })}
        </section>

        <section className="game-rules-section game-rules-split product-panel">
          <div>
            <span className="game-rules-kicker">Practice</span>
            <h2>Learn the concept before pressure</h2>
            <p>
              Practice problems are ordered by level and concept. Guided problems help
              you learn the pattern, normal practice helps you apply it, and skipped
              problems become recovery targets.
            </p>
          </div>
          <div className="game-rules-list">
            <div>
              <BadgeCheck size={18} aria-hidden="true" />
              A solved practice problem stays solved, even if you miss it later.
            </div>
            <div>
              <Gauge size={18} aria-hidden="true" />
              Readiness rises from solves and drops when recovery signals pile up.
            </div>
            <div>
              <Sparkles size={18} aria-hidden="true" />
              Hints unlock based on the problem type and your attempts.
            </div>
          </div>
        </section>

        <section className="game-rules-section product-panel">
          <div className="game-rules-section-heading">
            <span className="game-rules-kicker">Arena</span>
            <h2>Timed rounds, shared problems, one official attempt</h2>
          </div>
          <div className="game-rules-arena-grid">
            <article>
              <Clock3 size={21} aria-hidden="true" />
              <strong>Reading phase</strong>
              <p>
                Read the problem, input, output, and edge cases. Run and Submit stay
                locked until coding begins.
              </p>
            </article>
            <article>
              <PlayCircle size={21} aria-hidden="true" />
              <strong>Coding phase</strong>
              <p>
                Run preview tests as needed, then submit once when you believe the
                solution is ready.
              </p>
            </article>
            <article>
              <Flag size={21} aria-hidden="true" />
              <strong>Round result</strong>
              <p>
                Correct wins the round. Wrong, error, timeout, or no winner can cost
                lives depending on the round state.
              </p>
            </article>
          </div>
          <ul className="game-rules-check-list">
            {arenaRules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </section>

        <section className="game-rules-two-column">
          <div className="game-rules-section product-panel">
            <div className="game-rules-section-heading">
              <span className="game-rules-kicker">Results</span>
              <h2>What the judge means</h2>
            </div>
            <div className="game-rules-table">
              {resultRows.map(([label, description]) => (
                <div key={label}>
                  <strong>{label}</strong>
                  <span>{description}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="game-rules-section product-panel">
            <div className="game-rules-section-heading">
              <span className="game-rules-kicker">Progress</span>
              <h2>Different numbers mean different things</h2>
            </div>
            <div className="game-rules-table">
              {rewardRows.map(([label, description]) => (
                <div key={label}>
                  <strong>{label}</strong>
                  <span>{description}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="game-rules-section game-rules-flow product-panel">
          <div>
            <span className="game-rules-kicker">Best way to play</span>
            <h2>Keep the loop simple</h2>
          </div>
          <ol>
            {bestFlow.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <section className="game-rules-footer learner-callout">
          <div>
            <ShieldCheck size={22} aria-hidden="true" />
            <span>
              Fair play is server-controlled: same arena problem, one official submit,
              secret tests hidden, and match state decided by backend time.
            </span>
          </div>
          {error && <p className="game-rules-error">{error}</p>}
          {onboardingComplete ? (
            <div className="game-rules-actions">
              <button className="btn btn-secondary" type="button" onClick={handleReferenceExit}>
                Back
              </button>
              <button className="btn btn-primary" type="button" onClick={() => navigate("/practice")}>
                Start Practice
              </button>
            </div>
          ) : (
            <div className="game-rules-actions">
              <button
                className="btn btn-primary"
                type="button"
                onClick={handleContinue}
                disabled={saving}
              >
                <Medal size={16} aria-hidden="true" />
                {saving ? "Saving..." : "I understand, start playing"}
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default GameRules;
