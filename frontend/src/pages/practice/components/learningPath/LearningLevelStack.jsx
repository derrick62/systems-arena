import React from "react";
import LearningLevelSection from "./LearningLevelSection";

const LearningLevelStack = ({
  levels,
  recommendedTopicId,
  onShowBriefing,
  onStartConcept,
}) => (
  <div className="lp-shell">
    <main className="lp-level-stack">
      {levels?.length === 0 ? (
        <section className="lp-empty-path learner-empty-state">
          <h2>No practice path is available yet</h2>
          <p>
            Practice levels and topics will appear here after they are published.
          </p>
        </section>
      ) : (
        levels?.map((level) => (
          <LearningLevelSection
            key={level.level_id}
            level={level}
            recommendedTopicId={recommendedTopicId}
            onShowBriefing={onShowBriefing}
            onStartConcept={onStartConcept}
          />
        ))
      )}
    </main>
  </div>
);

export default LearningLevelStack;
