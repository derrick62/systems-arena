import React from "react";
import "./SubmissionResultModal.css";

const SubmissionResultModal = ({
  open,
  mode = "practice",
  title = "Submission Accepted",
  message,
  details = [],
  children,
  primaryLabel = "Continue",
  secondaryLabel,
  onPrimary,
  onSecondary,
}) => {
  if (!open) return null;

  return (
    <div className="submission-result-backdrop" role="presentation">
      <section
        className={`submission-result-modal submission-result-${mode}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-result-title"
      >
        <div className="submission-result-header">
          <span className="submission-result-mark" aria-hidden="true" />
          <div>
            <span className="submission-result-kicker">
              {mode === "competitive" ? "Official Submission" : "Practice Progress"}
            </span>
            <h2 id="submission-result-title">{title}</h2>
          </div>
        </div>

        {message && <p className="submission-result-message">{message}</p>}

        {details.length > 0 && (
          <div className="submission-result-details">
            {details.map((item) => (
              <div key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        )}

        {children}

        <div className="submission-result-actions">
          {secondaryLabel && (
            <button
              type="button"
              className="submission-result-secondary"
              onClick={onSecondary}
            >
              {secondaryLabel}
            </button>
          )}
          <button
            type="button"
            className="submission-result-primary"
            onClick={onPrimary}
          >
            {primaryLabel}
          </button>
        </div>
      </section>
    </div>
  );
};

export default SubmissionResultModal;
