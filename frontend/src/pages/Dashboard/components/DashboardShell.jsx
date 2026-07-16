import React from "react";
import LoadingSkeleton from "../../../components/LoadingSkeleton/LoadingSkeleton";

export const DashboardLoadingState = () => (
  <section className="dashboard-loading-state product-page-loading" aria-live="polite">
    <LoadingSkeleton variant="page" rows={4} />
  </section>
);

export const DashboardErrorAlert = ({ error, onDismiss }) => {
  if (!error) return null;

  return (
    <div className="dashboard-error learner-alert">
      <span>{error}</span>
      <button type="button" onClick={onDismiss}>Dismiss</button>
    </div>
  );
};
