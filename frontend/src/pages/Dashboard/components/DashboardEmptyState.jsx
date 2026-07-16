import React from "react";
import { BookOpenCheck, ShieldCheck, Trophy } from "lucide-react";
import Card from "../../../components/Card/Card";

const DashboardEmptyState = ({ onStartMatch, onStartPractice }) => (
  <Card className="welcome-card dashboard-welcome-card">
    <div className="welcome-hero">
      <span className="dashboard-kicker product-kicker">First mission</span>
      <h2>Start your coding path</h2>
      <p>
        Build confidence in practice first, then step into live matches when your
        readiness signal is stronger.
      </p>
      <div className="welcome-path-steps">
        <span>
          <BookOpenCheck size={15} />
          Learn fundamentals
        </span>
        <span>
          <ShieldCheck size={15} />
          Build readiness
        </span>
        <span>
          <Trophy size={15} />
          Enter the arena
        </span>
      </div>
      <div className="welcome-actions learner-action-row">
        <button className="btn btn-primary btn-lg" type="button" onClick={onStartPractice}>
          Start Practice
        </button>
        <button className="btn btn-secondary btn-lg" type="button" onClick={onStartMatch}>
          Find a Match
        </button>
      </div>
    </div>
  </Card>
);

export default DashboardEmptyState;
