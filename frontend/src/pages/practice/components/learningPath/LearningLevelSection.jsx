import React from "react";
import { Lock } from "lucide-react";
import { getLevelSummary } from "../../utils/learningPathUtils";
import LearningTopicRow from "./LearningTopicRow";

const LearningLevelSection = ({
  level,
  recommendedTopicId,
  onShowBriefing,
  onStartConcept,
}) => {
  const { topics, completedInLevel, availableInLevel, remainingInLevel } =
    getLevelSummary(level);

  return (
    <section
      className={`lp-level-section ${!level.is_unlocked ? "is-locked" : ""}`}
    >
      <div className="lp-level-header">
        <div className="lp-level-main">
          <div className="lp-level-title-row">
            <span className="lp-level-index">Level {level.order_num}</span>
            {!level.is_unlocked ? (
              <span className="lp-status product-status-pill is-locked status-locked">
                <Lock size={12} /> Locked
              </span>
            ) : completedInLevel === topics.length && topics.length > 0 ? (
              <span className="lp-status product-status-pill is-success status-complete">
                Complete
              </span>
            ) : (
              <span className="lp-status product-status-pill is-neutral status-available">
                {availableInLevel} available
              </span>
            )}
          </div>
          <h2>{level.name}</h2>
          <p>{level.description}</p>
          {!level.is_unlocked && level.lock_reason && (
            <p className="lp-lock-reason">{level.lock_reason}</p>
          )}
        </div>
        <div className="lp-level-progress">
          <strong>{level.is_unlocked ? `${level.progress}%` : "0%"}</strong>
          <span>
            {completedInLevel}/{topics.length} topics
          </span>
        </div>
      </div>

      {level.is_unlocked ? (
        <div className="lp-topic-list">
          {topics.map((topic) => (
            <LearningTopicRow
              key={topic.concept_id}
              topic={topic}
              isRecommended={recommendedTopicId === topic.concept_id}
              onShowBriefing={onShowBriefing}
              onStartConcept={onStartConcept}
            />
          ))}
        </div>
      ) : (
        <div className="lp-locked-preview">
          <Lock size={18} />
          <div>
            <strong>This level unlocks later</strong>
            <p>
              {level.lock_reason ||
                "Complete the previous level to unlock these topics."}
            </p>
          </div>
        </div>
      )}

      {level.is_unlocked && (
        <div className="lp-level-footnote">
          <span>{availableInLevel} available</span>
          <span>{completedInLevel} complete</span>
          <span>{remainingInLevel} remaining</span>
        </div>
      )}
    </section>
  );
};

export default LearningLevelSection;
