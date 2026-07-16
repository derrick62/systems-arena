import React from "react";
import { CheckCircle2, Lock, Play } from "lucide-react";
import {
  getProgressColor,
  getProgressPercent,
  getReadinessText,
  getTopicAction,
  getTopicStatus,
  getTopicStatusTone,
} from "../../utils/learningPathUtils";

const LearningTopicRow = ({
  topic,
  isRecommended,
  onShowBriefing,
  onStartConcept,
}) => {
  const action = getTopicAction(topic);
  const progressPercent = getProgressPercent(topic);
  const status = getTopicStatus(topic);
  const readinessText = getReadinessText(topic);

  return (
    <article
      className={`lp-topic-row ${!topic.is_unlocked ? "is-locked" : ""} ${
        isRecommended ? "is-recommended" : ""
      }`}
    >
      <div className="lp-topic-content">
        <div className="lp-topic-title-row">
          <h3>{topic.name}</h3>
          <span
            className={`lp-status product-status-pill ${getTopicStatusTone(status)} status-${status
              .toLowerCase()
              .replace(" ", "-")}`}
          >
            {status}
          </span>
          {isRecommended && (
            <span className="lp-status product-status-pill is-next status-next">
              Next
            </span>
          )}
          {topic.recovery?.hasRecovery && (
            <span className="lp-status product-status-pill is-recovery status-recovery">
              Recovery
            </span>
          )}
        </div>
        <p className="lp-topic-desc">{topic.description}</p>
        <div className="lp-topic-metadata">
          <span>
            {topic.progress.solved}/{topic.practice_count} solved
          </span>
          <span>{readinessText}</span>
        </div>
        {!topic.is_unlocked && topic.lock_reason && (
          <p className="lp-lock-reason">{topic.lock_reason}</p>
        )}
      </div>

      <div className="lp-topic-progress">
        {topic.is_unlocked && (
          <>
            <div className="lp-topic-progress-bar">
              <div
                className="lp-topic-progress-fill"
                style={{
                  width: `${progressPercent}%`,
                  backgroundColor: getProgressColor(progressPercent),
                }}
              />
            </div>
            <span>{progressPercent}% complete</span>
          </>
        )}
      </div>

      {topic.is_unlocked ? (
        <button
          className={`lp-topic-action ${action.className}`}
          onClick={() =>
            topic.progress.solved === 0
              ? onShowBriefing(topic)
              : onStartConcept(topic.concept_id)
          }
        >
          {topic.progress.completed ? (
            <CheckCircle2 size={15} />
          ) : (
            <Play size={15} />
          )}
          {action.text}
        </button>
      ) : (
        <button className="lp-topic-action btn-locked" disabled>
          <Lock size={14} />
          Locked
        </button>
      )}
    </article>
  );
};

export default LearningTopicRow;
