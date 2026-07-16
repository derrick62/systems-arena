import React, { useEffect, useState } from "react";
import "./FeedbackMessage.css";

const FeedbackMessage = ({
  type = "error",
  title,
  message,
  details = [],
  actionLabel,
  onAction,
  onDismiss,
  autoDismiss = 0,
  show = true,
  variant = "banner",
  compact = false,
}) => {
  const [visible, setVisible] = useState(show);

  useEffect(() => {
    setVisible(show);
  }, [show]);

  useEffect(() => {
    if (!visible || autoDismiss <= 0) return undefined;

    const timer = setTimeout(() => {
      setVisible(false);
      if (onDismiss) onDismiss();
    }, autoDismiss);

    return () => clearTimeout(timer);
  }, [autoDismiss, visible, onDismiss]);

  if (!visible || (!title && !message)) return null;

  const handleDismiss = () => {
    setVisible(false);
    if (onDismiss) onDismiss();
  };

  return (
    <div
      className={`feedback-message feedback-${type} feedback-${variant} ${compact ? "is-compact" : ""}`}
      role={type === "error" ? "alert" : "status"}
    >
      <span className="feedback-marker" aria-hidden="true" />
      <div className="feedback-body">
        {title && <strong>{title}</strong>}
        {message && <span>{message}</span>}
        {details.length > 0 && (
          <div className="feedback-details">
            {details.map((detail) => (
              <small key={`${detail.label}-${detail.value}`}>
                <b>{detail.label}</b> {detail.value}
              </small>
            ))}
          </div>
        )}
      </div>
      {actionLabel && onAction && (
        <button className="feedback-action" type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
      {onDismiss && (
        <button
          className="feedback-dismiss"
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss message"
        >
          Close
        </button>
      )}
    </div>
  );
};

export default FeedbackMessage;
