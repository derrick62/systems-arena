import React from "react";

const DashboardStatsBar = ({
  hydrating,
  readinessTone,
  recentForm,
  recentWins,
  statsBarItems,
}) => (
  <section
    className={`dashboard-stats-bar learner-metric-strip readiness-${readinessTone} ${hydrating ? "is-hydrating" : ""}`}
    aria-label="Player status summary"
  >
    {statsBarItems.map((item) => (
      <article className="dashboard-stat-card learner-metric-card" key={item.label}>
        <span>{item.label}</span>
        <strong>{item.value}</strong>
        <small>{item.detail}</small>
      </article>
    ))}

    <article className="dashboard-stat-card learner-metric-card dashboard-form-stat">
      <span>Form</span>
      {recentForm.length > 0 ? (
        <div className="form-dots" aria-label={`Recent form: ${recentForm.join(", ")}`}>
          {recentForm.map((result, index) => (
            <span
              key={`${result}-${index}`}
              className={`form-dot dot-${result}`}
              title={`Match ${index + 1}: ${result}`}
            >
              {result === "win" ? "W" : result === "loss" ? "L" : "D"}
            </span>
          ))}
        </div>
      ) : (
        <strong>—</strong>
      )}
      <small>
        {recentForm.length > 0
          ? `${recentWins} wins in last ${recentForm.length}`
          : "Compete to build form"}
      </small>
    </article>
  </section>
);

export default DashboardStatsBar;
