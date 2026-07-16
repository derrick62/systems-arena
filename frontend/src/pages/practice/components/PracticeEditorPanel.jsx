import CodeEditor from "../../../components/CodeEditor/CodeEditor";
import RunConsole from "../../../components/RunConsole/RunConsole";

const EDITOR_OPTIONS = {
  fontSize: 14,
  fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
  minimap: { enabled: false },
  lineNumbers: "on",
  wordWrap: "on",
  tabSize: 4,
  insertSpaces: true,
  autoIndent: "full",
  scrollBeyondLastLine: false,
  padding: { top: 12, bottom: 12 },
};

const PracticeEditorPanel = ({
  code,
  language,
  onCodeChange,
  onLanguageChange,
  onRunCode,
  onSkip,
  onSubmit,
  onMount,
  problem,
  runResult,
  runningCode,
  submitting,
}) => (
  <main className="pa-editor">
    <div className="pa-editor-wrapper">
      <CodeEditor
        height="100%"
        language={language || "cpp"}
        value={code}
        onChange={(value) => onCodeChange(value || "")}
        onMount={onMount}
        options={EDITOR_OPTIONS}
      />
    </div>

    <RunConsole result={runResult} running={runningCode} context="practice" />

    <div className="pa-actions">
      <div className="pa-actions-left">
        <select
          className="language-selector"
          value={language || "cpp"}
          onChange={(event) => onLanguageChange(event.target.value)}
          disabled
          aria-label="Select programming language"
        >
          <option value="cpp">C++</option>
        </select>
      </div>

      <div className="pa-actions-right">
        <button
          className="btn btn-run"
          onClick={onRunCode}
          title="Run checks visible tests only. It does not record progress."
          disabled={runningCode || submitting}
        >
          {runningCode ? "Running..." : "Run"}
        </button>
        <button
          className="btn btn-primary btn-submit-practice"
          onClick={onSubmit}
          disabled={submitting}
        >
          {submitting
            ? "Submitting..."
            : problem?.practice_type === "guided"
              ? "Check Answer"
              : "Submit"}
        </button>
        <button className="btn btn-secondary" onClick={onSkip}>
          Skip
        </button>
      </div>
    </div>
  </main>
);

export default PracticeEditorPanel;
