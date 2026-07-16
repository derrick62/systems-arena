import React from "react";
import { Target } from "lucide-react";

const LearningPathHero = ({
  completedTopics,
  nextAction,
  nextTopic,
  overallProgress,
  onNextAction,
  totalProblems,
  totalSolved,
}) => (
  <section className="learning-path-hero" aria-label="Practice learning summary">
    <div className="lp-hero-main">
      <span className="learning-kicker">Guided Practice Path</span>
      <h1>Your Learning Path</h1>
      <p>
        Move through the curriculum one focused topic at a time. The path
        keeps track of progress and what should come next.
      </p>
    </div>

    <div className="lp-hero-progress">
      <div className="lp-progress-summary-head">
        <span className="learning-kicker">Path progress</span>
        <strong>{overallProgress}%</strong>
      </div>
      <div
        className="lp-progress-linear"
        role="progressbar"
        aria-label="Learning path completion"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={overallProgress}
      >
        <span style={{ width: `${overallProgress}%` }} />
      </div>
      <div className="lp-progress-summary-grid">
        <span>
          <b>{totalSolved}</b>
          Solved
        </span>
        <span>
          <b>{totalProblems}</b>
          Total
        </span>
        <span>
          <b>{completedTopics}</b>
          Topics complete
        </span>
      </div>
    </div>

    {nextTopic || nextAction ? (
      <div className="learning-next-step learning-next-step-hero">
        <div>
          <span className="learning-kicker">Recommended Next Step</span>
          <h2>{nextAction?.label || nextTopic.name}</h2>
          <p>
            {nextAction?.reason ||
              `Level ${nextTopic.levelOrder}: ${nextTopic.levelName} · ${
                nextTopic.progress.solved > 0
                  ? `${nextTopic.progress.solved}/${nextTopic.practice_count} solved`
                  : "Start with the topic briefing before entering practice."
              }`}
          </p>
        </div>
        <button
          className="btn-topic-action btn-start btn-next-step"
          onClick={onNextAction}
        >
          <Target size={16} />
          {nextAction?.type === "practice_recovery"
            ? "Recover"
            : nextTopic?.progress?.solved > 0
              ? "Continue"
              : "Start"}
        </button>
      </div>
    ) : (
      <div className="learning-next-step learning-next-step-complete">
        <div>
          <span className="learning-kicker">Path Complete</span>
          <h2>Every available topic is complete</h2>
          <p>
            Review completed topics to keep your skills sharp or move into
            competitive practice when ready.
          </p>
        </div>
        <span className="lp-status product-status-pill is-success status-complete">
          Complete
        </span>
      </div>
    )}
  </section>
);

export default LearningPathHero;
