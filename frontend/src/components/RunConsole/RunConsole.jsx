/**
 * RunConsole.jsx - Compact Execution Terminal
 * --------------------------------------------
 * Shows what your code actually printed, plus any compile or runtime errors.
 * No test case anatomy, no expected output, no per-test breakdown.
 *
 * Layout:
 *   Resize handle  ─── drag upward to expand, downward to collapse
 *   Header         Console                    Passed 2/3 visible · 0.031s
 *   Body           stdout
 *                  stderr / compile error if present
 *
 * Expansion behaviour:
 *   - Dragging the handle upward grows the panel; dragging down shrinks it.
 *   - Height is clamped between CONSOLE_MIN_H and CONSOLE_MAX_H.
 *   - The panel never grows into the editor — it lives below it and expands
 *     into its own reserved space, so nothing above it shifts.
 *   - Scrolling is self-contained: overflow-y: auto on the body means the
 *     page never scrolls to reveal more console content.
 *
 * Teaching (hints, expected output, test case details) stays on the problem panel.
 *
 * @module components/RunConsole
 */

import React, { useState, useRef, useCallback, useEffect } from "react";
import "./RunConsole.css";

// ── Constants ────────────────────────────────────────────────
const CONSOLE_MIN_H = 36;   // collapsed — header only, body hidden
const CONSOLE_DEFAULT_H = 112;
const CONSOLE_MAX_H = 220;

// ==============================
// Helpers
// ==============================

/**
 * Collect the stdout lines from all visible test results.
 * Each test's output is separated by a blank line so the user can see
 * where one run ends and the next begins when there are multiple cases.
 */
const collectStdout = (results = []) => {
  const outputs = results
    .map((r) => (r.output || "").trimEnd())
    .filter((o) => o.length > 0);
  return outputs.join("\n\n");
};

/**
 * Extract the first meaningful error string from the result.
 * Compilation errors live on result.results[i].error when statusId is
 * COMPILATION_ERROR. Runtime errors live there too, or on result.error
 * for system-level failures.
 */
const extractError = (result) => {
  if (!result) return "";
  if (result.error) return result.error;
  const failed = (result.results || []).find((r) => r.error);
  return failed?.error || "";
};

/**
 * Build the single compact status line shown in the header.
 */
const buildStatusLine = (result) => {
  if (!result) return "";

  const { status, testsPassed, testsTotal, totalTime } = result;
  const timeStr = `${Number(totalTime || 0).toFixed(3)}s`;

  if (status === "SYNTAX_ERROR")        return `Compilation failed · ${timeStr}`;
  if (status === "TIME_LIMIT_EXCEEDED") return `Time limit exceeded · ${timeStr}`;
  if (status === "SYSTEM_ERROR")        return "Execution engine unavailable";

  if (typeof testsPassed === "number" && typeof testsTotal === "number") {
    const label =
      status === "CORRECT"
        ? `All ${testsTotal} visible checks passed`
        : `Passed ${testsPassed}/${testsTotal} visible`;
    return `${label} · ${timeStr}`;
  }

  return status || "";
};

// ==============================
// Component
// ==============================

/**
 * RunConsole — terminal-style output panel with upward drag-to-resize.
 *
 * @param {Object}  props
 * @param {Object}  [props.result]         Execution result from pistonService
 * @param {boolean} [props.running=false]  Whether code is currently executing
 * @param {string}  [props.language='cpp'] Kept for API compat, unused in display
 */
const RunConsole = ({ result, running = false, language = "cpp" }) => {
  const [height, setHeight] = useState(CONSOLE_DEFAULT_H);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartY = useRef(0);
  const dragStartH = useRef(CONSOLE_DEFAULT_H);

  // Auto-expand to a comfortable reading height when new output arrives,
  // but only if the user hasn't manually collapsed below default.
  useEffect(() => {
    if (result && height < CONSOLE_DEFAULT_H) {
      setHeight(CONSOLE_DEFAULT_H);
    }
  }, [result]);

  // ── Drag handlers ──────────────────────────────────────────

  const onDragStart = useCallback((e) => {
    // Support both mouse and touch
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragStartY.current = clientY;
    dragStartH.current = height;
    setIsDragging(true);
    e.preventDefault();
  }, [height]);

  useEffect(() => {
    if (!isDragging) return;

    const onMove = (e) => {
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      // Moving the handle UP (negative delta) increases height
      const delta = dragStartY.current - clientY;
      const next = Math.min(
        CONSOLE_MAX_H,
        Math.max(CONSOLE_MIN_H, dragStartH.current + delta),
      );
      setHeight(next);
    };

    const onEnd = () => setIsDragging(false);

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onEnd);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
    };
  }, [isDragging]);

  // ── Derived display values ─────────────────────────────────

  const statusLine = running ? "Running visible checks..." : buildStatusLine(result);
  const stdout     = collectStdout(result?.results);
  const errorText  = extractError(result);

  const statusMod =
    !result                                                                  ? "" :
    result.status === "CORRECT"                                              ? "status-ok" :
    ["SYNTAX_ERROR", "RUNTIME_ERROR", "SYSTEM_ERROR"].includes(result.status) ? "status-err" :
    "status-warn";

  // Body is hidden when collapsed to header-only height
  const isCollapsed = height <= CONSOLE_MIN_H + 4;

  return (
    <div
      className={`console-wrap${isDragging ? " console-dragging" : ""}`}
      style={{ height: `${height}px` }}
      aria-label="Execution console"
    >
      {/* ── Drag handle — sits above the header, draggable upward ── */}
      <div
        className="console-resize-handle"
        onMouseDown={onDragStart}
        onTouchStart={onDragStart}
        title="Drag to resize console"
        aria-label="Resize console"
        role="separator"
        aria-orientation="horizontal"
      >
        <span className="console-resize-dots" aria-hidden="true" />
      </div>

      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="console-header">
        <span className="console-title">Console</span>
        {statusLine
          ? <span className={`console-status ${statusMod}`}>{statusLine}</span>
          : <span className="console-hint">Run your code to see output here.</span>
        }
      </div>

      {/* ── Body — only rendered when panel is not collapsed ───── */}
      {!isCollapsed && (
        <div className="console-body">

          {/* Running */}
          {running && (
            <div className="console-running-state">
              <span>Running visible checks</span>
              <div className="console-running-bar" aria-hidden="true">
                <i />
              </div>
            </div>
          )}

          {/* Output */}
          {!running && result && (
            <>
              {stdout && (
                <pre className="console-stdout">{stdout}</pre>
              )}
              {!stdout && !errorText && (
                <span className="console-idle console-no-output">(no output)</span>
              )}
              {errorText && (
                <pre className="console-stderr">{errorText}</pre>
              )}
            </>
          )}

          {/* Idle — no result yet and not running */}
          {!running && !result && (
            <span className="console-idle">
              Press <kbd>Run</kbd> to execute against visible test cases.
            </span>
          )}

        </div>
      )}
    </div>
  );
};

export default RunConsole;
