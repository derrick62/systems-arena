import React from "react";
import { Award, Sparkles, Star } from "lucide-react";
import { summarizeRewards } from "../../utils/rewards";
import "./RewardSummary.css";

const RewardSummary = ({ rewards = [], userId = null, compact = false }) => {
  const summary = summarizeRewards(rewards, userId);

  if (!summary.hasRewards) return null;

  return (
    <section className={`reward-summary ${compact ? "reward-summary-compact" : ""}`}>
      <div className="reward-summary-header">
        <span className="reward-summary-icon" aria-hidden="true">
          <Sparkles size={16} />
        </span>
        <div>
          <span>Rewards earned</span>
          <strong>
            {summary.totalXp > 0 ? `+${summary.totalXp} XP` : "Progress saved"}
          </strong>
        </div>
      </div>

      <div className="reward-summary-pills">
        {summary.totalPoints > 0 && (
          <span>
            <Star size={13} />
            +{summary.totalPoints} pts
          </span>
        )}
        {summary.achievements.map((achievement) => (
          <span key={achievement.eventKey || achievement.metadata.achievementId}>
            <Award size={13} />
            {achievement.metadata.title || "Achievement unlocked"}
          </span>
        ))}
      </div>
    </section>
  );
};

export default RewardSummary;
