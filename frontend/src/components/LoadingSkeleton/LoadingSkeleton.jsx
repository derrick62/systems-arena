/**
 * LoadingSkeleton.jsx - Reusable Loading Skeleton
 * -----------------------------------------------
 * Provides animated placeholder loading states for content that is
 * being fetched. Uses subtle pulse animations to indicate activity.
 *
 * Variants:
 *   - text: Single line of text placeholder
 *   - card: Card-shaped placeholder with title and body lines
 *   - list: Compact list rows
 *   - table: Header + table rows
 *   - page: Page header + card/list placeholders
 *   - button: Button-shaped placeholder
 *   - avatar: Circular avatar placeholder
 *
 * Usage:
 *   <LoadingSkeleton variant="text" width="200px" />
 *   <LoadingSkeleton variant="card" lines={3} />
 *
 * @module components/LoadingSkeleton
 */

import React from "react";
import "./LoadingSkeleton.css";

/**
 * LoadingSkeleton component.
 *
 * @param {Object} props
 * @param {string} [props.variant='text'] - Skeleton shape: 'text' | 'card' | 'button' | 'avatar' | 'custom'
 * @param {string} [props.width] - Override width (CSS value)
 * @param {string} [props.height] - Override height (CSS value)
 * @param {number} [props.lines=1] - Number of lines for 'card' variant
 * @param {number} [props.rows=3] - Number of rows for list/table/page variants
 * @param {string} [props.className] - Additional CSS classes
 * @returns {JSX.Element}
 */
const LoadingSkeleton = ({
  variant = "text",
  width,
  height,
  lines = 1,
  rows = 3,
  className = "",
}) => {
  // Build inline style for custom dimensions
  const customStyle = {};
  if (width) customStyle.width = width;
  if (height) customStyle.height = height;

  // Render based on variant
  switch (variant) {
    case "text":
      return (
        <div
          className={`skeleton skeleton-text ${className}`}
          style={customStyle}
          aria-hidden="true"
        />
      );

    case "card":
      return (
        <div className={`skeleton-card ${className}`} aria-hidden="true">
          {/* Title line (wider) */}
          <div
            className="skeleton skeleton-text"
            style={{ width: "60%", marginBottom: "12px" }}
          />
          {/* Body lines */}
          {Array.from({ length: lines }, (_, i) => (
            <div
              key={i}
              className="skeleton skeleton-text"
              style={{
                width: `${85 - i * 10}%`,
                marginBottom: "8px",
              }}
            />
          ))}
        </div>
      );

    case "list":
      return (
        <div className={`skeleton-list ${className}`} aria-hidden="true">
          {Array.from({ length: rows }, (_, i) => (
            <div className="skeleton-list-row" key={i}>
              <div className="skeleton skeleton-avatar" />
              <div className="skeleton-list-copy">
                <div className="skeleton skeleton-text" style={{ width: `${72 - i * 7}%` }} />
                <div className="skeleton skeleton-text skeleton-text-small" style={{ width: `${52 - i * 5}%` }} />
              </div>
            </div>
          ))}
        </div>
      );

    case "table":
      return (
        <div className={`skeleton-table ${className}`} aria-hidden="true">
          <div className="skeleton-table-head">
            <div className="skeleton skeleton-text" style={{ width: "24%" }} />
            <div className="skeleton skeleton-text" style={{ width: "18%" }} />
            <div className="skeleton skeleton-text" style={{ width: "16%" }} />
          </div>
          {Array.from({ length: rows }, (_, i) => (
            <div className="skeleton-table-row" key={i}>
              <div className="skeleton skeleton-text" style={{ width: `${58 - i * 4}%` }} />
              <div className="skeleton skeleton-text" style={{ width: `${32 + i * 3}%` }} />
              <div className="skeleton skeleton-button" />
            </div>
          ))}
        </div>
      );

    case "page":
      return (
        <div className={`skeleton-page ${className}`} aria-hidden="true">
          <div className="skeleton-page-header">
            <div>
              <div className="skeleton skeleton-text skeleton-text-small" style={{ width: "110px" }} />
              <div className="skeleton skeleton-text" style={{ width: "220px" }} />
              <div className="skeleton skeleton-text" style={{ width: "320px" }} />
            </div>
            <div className="skeleton skeleton-button" />
          </div>
          <div className="skeleton-page-grid">
            {Array.from({ length: Math.min(rows, 4) }, (_, i) => (
              <div className="skeleton-card" key={i}>
                <div className="skeleton skeleton-text" style={{ width: "50%", marginBottom: "12px" }} />
                <div className="skeleton skeleton-text" style={{ width: "72%" }} />
              </div>
            ))}
          </div>
          <div className="skeleton-card">
            {Array.from({ length: rows }, (_, i) => (
              <div
                key={i}
                className="skeleton skeleton-text"
                style={{ width: `${90 - i * 8}%`, marginBottom: "10px" }}
              />
            ))}
          </div>
        </div>
      );

    case "button":
      return (
        <div
          className={`skeleton skeleton-button ${className}`}
          style={customStyle}
          aria-hidden="true"
        />
      );

    case "avatar":
      return (
        <div
          className={`skeleton skeleton-avatar ${className}`}
          style={customStyle}
          aria-hidden="true"
        />
      );

    case "custom":
    default:
      return (
        <div
          className={`skeleton ${className}`}
          style={customStyle}
          aria-hidden="true"
        />
      );
  }
};

export default LoadingSkeleton;
