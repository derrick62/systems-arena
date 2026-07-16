import React from "react";
import { Play } from "lucide-react";

const DashboardHero = ({
  activeMatch,
  heroDescription,
  heroTone,
  nextAction,
  onForfeit,
}) => (
  <section className={`dashboard-hero learner-mission-panel ${heroTone}`}>
    <div className="dashboard-hero-main">
      <span className="dashboard-kicker product-kicker">Player cockpit</span>
      <h1 className="learner-mission-title">
        {activeMatch ? "Live match in progress" : nextAction.label}
      </h1>
      <p className="learner-mission-copy">{heroDescription}</p>

      {activeMatch && (
        <div className="dashboard-live-details">
          <span>
            Round {activeMatch.currentRound}/{activeMatch.totalRounds}
          </span>
          <span>{activeMatch.myLives} lives</span>
          {activeMatch.concept && <span>{activeMatch.concept}</span>}
          <span>{activeMatch.solo ? "Solo session" : `vs ${activeMatch.opponent}`}</span>
        </div>
      )}

      <div className="dashboard-hero-actions learner-action-row">
        <button className="btn btn-primary" type="button" onClick={nextAction.action}>
          <Play size={16} />
          {activeMatch ? "Rejoin Match" : "Start Next Move"}
        </button>
        {activeMatch && (
          <button
            className="btn btn-danger-outline"
            type="button"
            onClick={onForfeit}
          >
            Forfeit
          </button>
        )}
      </div>
    </div>
  </section>
);

export default DashboardHero;
