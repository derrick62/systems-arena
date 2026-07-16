import { memo, useCallback, useMemo } from "react";
import CodeEditor from "../../../components/CodeEditor/CodeEditor";
import RunConsole from "../../../components/RunConsole/RunConsole";

const ArenaWorkbench = ({
  shouldRenderEditor,
  navigating,
  language,
  code,
  phase,
  phaseConstants,
  hasSubmitted,
  runResult,
  runningCode,
  connected,
  submitting,
  submissionPending,
  onCodeChange,
  onEditorMount,
  onLanguageChange,
  onRunCode,
  onSubmit,
}) => {
  const editorOptions = useMemo(
    () => ({
      fontSize: 14,
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
      minimap: { enabled: false },
      lineNumbers: "on",
      wordWrap: "on",
      tabSize: 4,
      insertSpaces: true,
      autoIndent: "full",
      readOnly:
        hasSubmitted ||
        phase === phaseConstants.READING ||
        phase === phaseConstants.ENDED ||
        navigating,
      scrollBeyondLastLine: false,
      renderLineHighlight: "line",
      cursorBlinking: "smooth",
      smoothScrolling: true,
      padding: { top: 12, bottom: 12 },
    }),
    [hasSubmitted, navigating, phase, phaseConstants],
  );

  const handleCodeChange = useCallback(
    (val) => onCodeChange(val || ""),
    [onCodeChange],
  );

  const handleLanguageSelect = useCallback(
    (event) => onLanguageChange(event.target.value),
    [onLanguageChange],
  );

  return (
    <main className="arena-editor">
      <div className="editor-wrapper">
        {shouldRenderEditor && !navigating && (
          <CodeEditor
            height="100%"
            language={language}
            value={code}
            onChange={handleCodeChange}
            onMount={onEditorMount}
            options={editorOptions}
            loading={<div className="editor-loading">Loading editor...</div>}
          />
        )}

        {(!shouldRenderEditor || navigating) && (
          <div className="editor-loading">Leaving arena...</div>
        )}

        {phase === phaseConstants.READING && !navigating && (
          <div className="reading-editor-overlay">
            <div>
              <strong>Editor opens when coding begins</strong>
              <span>
                Use this reading window to understand the problem and visible
                tests.
              </span>
            </div>
          </div>
        )}
      </div>

      <RunConsole result={runResult} running={runningCode} language={language} />

      <div className="arena-actions">
        <div className="arena-actions-left">
          <select
            className="language-selector"
            value={language}
            disabled
            onChange={handleLanguageSelect}
            aria-label="Select programming language"
          >
            <option value="cpp">C++</option>
          </select>
        </div>

        <div className="arena-actions-right">
          <button
            className="btn btn-run"
            onClick={onRunCode}
            title="Run checks visible tests only. It does not affect the round result."
            disabled={
              runningCode ||
              hasSubmitted ||
              phase !== phaseConstants.CODING ||
              phase === phaseConstants.ENDED ||
              !connected
            }
          >
            {runningCode ? "Running..." : "Run"}
          </button>

          {hasSubmitted ? (
            <div className="submit-locked-badge" role="status">
              <span aria-hidden="true">🔒</span>
              <strong>Submitted</strong>
              <small>
                {submissionPending ? "Running tests" : "Waiting for round result"}
              </small>
            </div>
          ) : (
            <button
              className="btn btn-primary btn-submit"
              onClick={onSubmit}
              disabled={
                submitting ||
                phase !== phaseConstants.CODING ||
                phase === phaseConstants.ENDED ||
                !connected
              }
            >
              {submitting
                ? "Submitting..."
                : submissionPending
                  ? "Running tests..."
                  : "Submit (Ctrl+Enter)"}
            </button>
          )}
        </div>
      </div>

      <p className="arena-action-footnote">
        Run checks visible tests only. Submit is your official round attempt and
        can decide the round outcome.
      </p>
    </main>
  );
};

export default memo(ArenaWorkbench);
