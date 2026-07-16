import React from "react";
import Header from "../../../../components/Header/Header";
import LoadingSkeleton from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../../../components/ErrorMessage/ErrorMessage";

export const LearningPathLoadingState = ({ onRefresh }) => (
  <div className="practice-learning-page product-page-shell">
    <Header title="Practice Mode" onRefresh={onRefresh} />
    <div className="practice-container product-container product-page-loading">
      <LoadingSkeleton variant="page" rows={4} />
    </div>
  </div>
);

export const LearningPathErrorState = ({ error, onDismiss, onRefresh }) => (
  <div className="practice-learning-page product-page-shell">
    <Header title="Practice Mode" onRefresh={onRefresh} />
    <div className="practice-container product-container">
      <ErrorMessage message={error} onDismiss={onDismiss} />
    </div>
  </div>
);
