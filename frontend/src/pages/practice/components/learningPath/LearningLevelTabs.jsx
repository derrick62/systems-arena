import React from "react";

const LearningLevelTabs = ({
  activeLevelId,
  levels,
  overallProgress,
  onSelectLevel,
}) => {
  if (!levels?.length) {
    return null;
  }

  return (
    <div className="lp-level-tabs" aria-label="Learning path levels">
      <button
        className={activeLevelId === "all" ? "active" : ""}
        aria-pressed={activeLevelId === "all"}
        onClick={() => onSelectLevel("all")}
      >
        <span>All Levels</span>
        <small>{overallProgress}%</small>
      </button>
      {levels.map((level) => (
        <button
          key={level.level_id}
          className={
            String(activeLevelId) === String(level.level_id) ? "active" : ""
          }
          aria-pressed={String(activeLevelId) === String(level.level_id)}
          onClick={() => onSelectLevel(level.level_id)}
        >
          <span>Level {level.order_num}</span>
          <small>{level.is_unlocked ? `${level.progress}%` : "Locked"}</small>
        </button>
      ))}
    </div>
  );
};

export default LearningLevelTabs;
