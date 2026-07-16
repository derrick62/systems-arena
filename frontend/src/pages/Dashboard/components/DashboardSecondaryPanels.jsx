import React from "react";
import { Activity, Target } from "lucide-react";
import Card from "../../../components/Card/Card";
import { getTierClass, numberOr } from "../utils/dashboardUtils";

const DashboardSecondaryPanels = ({
  currentTier,
  focusArea,
  nextTier,
  recommendedCount,
  stats,
  tierProgress,
}) => (
  <div className="dashboard-secondary-grid">
    <Card className="dashboard-secondary-panel focus-panel">
      <div className="dashboard-panel-header">
        <div>
          <span className="dashboard-kicker product-kicker">Focus area</span>
          <h3>{focusArea ? focusArea.name : "Build a clearer signal"}</h3>
        </div>
        <Target size={21} aria-hidden="true" />
      </div>
      {focusArea ? (
        <>
          <p>
            {focusArea.accuracy}% accuracy across recent arena rounds. This is the
            best place to sharpen your next practice block.
          </p>
          <div className="dashboard-chip-row">
            <span>{recommendedCount} recommended drills</span>
            <span>{numberOr(focusArea.rounds_played)} plays</span>
          </div>
        </>
      ) : (
        <p>
          Play more practice or arena rounds so the system can identify your
          strongest next improvement area.
        </p>
      )}
    </Card>

    <Card className={`dashboard-secondary-panel rank-context-panel ${getTierClass(stats.elo)}`}>
      <div className="dashboard-panel-header">
        <div>
          <span className="dashboard-kicker product-kicker">Next milestone</span>
          <h3>{nextTier ? `${Math.round(tierProgress)}% to ${nextTier.name}` : "Top tier tracked"}</h3>
        </div>
        <Activity size={21} aria-hidden="true" />
      </div>
      <div className="rank-progress-bar">
        <div className="rank-progress-fill" style={{ width: `${tierProgress}%` }} />
      </div>
      <p>
        {nextTier
          ? `${currentTier.name} now. Keep winning and training to strengthen your rank identity.`
          : "You are at the highest tracked tier. Keep playing to protect your form."}
      </p>
    </Card>
  </div>
);

export default DashboardSecondaryPanels;
