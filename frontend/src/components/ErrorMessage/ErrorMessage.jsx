/**
 * ErrorMessage.jsx - Consistent Error Display Component
 * -----------------------------------------------------
 * Displays error messages with a consistent look across the app.
 *
 * Variants:
 *   - banner: Full-width banner with dismiss button
 *   - inline: Compact inline message
 *   - toast: Floating notification (auto-dismissing)
 *
 * Usage:
 *   <ErrorMessage message="Something went wrong" />
 *   <ErrorMessage message="Invalid input" variant="inline" />
 *   <ErrorMessage message="Saved!" variant="toast" type="success" />
 *
 * @module components/ErrorMessage
 */

import React from "react";
import FeedbackMessage from "../FeedbackMessage";
import "./ErrorMessage.css";

/**
 * ErrorMessage component.
 *
 * @param {Object} props
 * @param {string} props.message - The error message to display
 * @param {string} [props.variant='banner'] - Display style: 'banner' | 'inline' | 'toast'
 * @param {string} [props.type='error'] - Semantic type: 'error' | 'warning' | 'success' | 'info'
 * @param {Function} [props.onDismiss] - Callback when dismissed
 * @param {number} [props.autoDismiss=0] - Auto-dismiss after ms (0 = no auto-dismiss)
 * @param {boolean} [props.show=true] - Whether to show the message
 * @returns {JSX.Element|null}
 */
const ErrorMessage = ({
  message,
  variant = "toast",
  type = "error",
  onDismiss,
  autoDismiss,
  show = true,
}) => {
  return (
    <FeedbackMessage
      type={type}
      message={message}
      variant={variant}
      onDismiss={onDismiss}
      autoDismiss={autoDismiss ?? (type === "success" ? 5000 : 0)}
      show={show}
      compact={variant === "inline"}
    />
  );
};

export default ErrorMessage;
