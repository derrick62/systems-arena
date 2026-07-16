import React from "react";
import { BookOpenCheck, Play, RotateCcw } from "lucide-react";
import Card from "../../../components/Card/Card";

const DashboardNextMoveCard = ({
  nextAction,
  nextMilestone,
  primaryRecovery,
  readinessScore,
  recoveryItems,
  sharedNextAction,
  trainingFocus,
  onFollowNextAction,
  onStartRecovery,
}) => (
  <Card className={`dashboard-next-move-card next-move-${nextAction.tone}`}>
    <div className="dashboard-next-move-header">
      <div>
        <span className="dashboard-kicker product-kicker">Your next move</span>
        <h2>{nextAction.label}</h2>
      </div>
      {nextAction.tone === "recovery" ? (
        <RotateCcw size={23} aria-hidden="true" />
      ) : (
        <BookOpenCheck size={23} aria-hidden="true" />
      )}
    </div>

    <p>{nextAction.detail}</p>

    <div className="dashboard-next-move-grid">
      <span>
        <b>{readinessScore}%</b>
        Readiness
      </span>
      <span>
        <b>{trainingFocus}</b>
        Focus
      </span>
      <span>
        <b>{nextMilestone}</b>
        Milestone
      </span>
    </div>

    {primaryRecovery && recoveryItems.length > 0 && (
      <div className="recovery-list compact-recovery-list">
        {recoveryItems.slice(0, 3).map((item) => (
          <button
            key={item.problemId || item.route || item.problemTitle}
            type="button"
            className="recovery-item"
            onClick={() => onStartRecovery(item)}
          >
            <span>
              <strong>{item.problemTitle || item.title || item.conceptName}</strong>
              <small>
                {[item.conceptName, item.difficulty].filter(Boolean).join(" · ") ||
                  "Recovery practice"}
              </small>
            </span>
            {item.status && <b>{item.status}</b>}
          </button>
        ))}
      </div>
    )}

    <div className="dashboard-next-actions learner-action-row">
      <button className="btn btn-primary" type="button" onClick={nextAction.action}>
        {nextAction.tone === "recovery" ? <RotateCcw size={16} /> : <Play size={16} />}
        {nextAction.tone === "recovery" ? "Start Recovery" : "Continue"}
      </button>

      {primaryRecovery && sharedNextAction && (
        <button
          className="btn btn-secondary"
          type="button"
          onClick={() => onFollowNextAction(sharedNextAction)}
        >
          Continue Training Instead
        </button>
      )}
    </div>
  </Card>
);

export default DashboardNextMoveCard;
