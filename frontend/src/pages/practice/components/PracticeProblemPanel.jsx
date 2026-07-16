import VisibleTestCases from "../../../components/VisibleTestCases";
import { getPracticeTypeLabel } from "../utils/practiceArenaUtils";
import PracticeProgressNav from "./PracticeProgressNav";
import PracticeReportBox from "./PracticeReportBox";
import PracticeResultZone from "./PracticeResultZone";

const PracticeProblemPanel = ({
  concept,
  currentIndex,
  error,
  feedback,
  onClearError,
  onCloseReport,
  onContinueAccepted,
  onDismissReview,
  onGoNext,
  onGoPrevious,
  onReportCategoryChange,
  onReportMessageChange,
  onReportSubmit,
  onReportToggle,
  onRevealSolution,
  onSelectProblem,
  onToggleHint,
  problem,
  progressStage,
  problems,
  reportCategory,
  reportMessage,
  reportNotice,
  reportOpen,
  reportSubmitting,
  reviewingAcceptedCode,
  sessionAttemptCount,
  showHint,
  showSolution,
}) => (
  <aside className="pa-problem">
    <div className="pa-problem-heading">
      <span className="pa-problem-kicker">{concept?.name || "Practice"}</span>
      <h2>{problem?.title || "Loading..."}</h2>
      <div className="pa-meta-row">
        <span className="pa-type-badge">{getPracticeTypeLabel(problem)}</span>
        {problem?.pattern_type && <span>{problem.pattern_type}</span>}
        {problem?.cognitive_level && <span>{problem.cognitive_level}</span>}
        {problem?.is_assessment ? <span>readiness check</span> : null}
        {problem?.estimated_time_sec && (
          <span>{Math.round(problem.estimated_time_sec / 60)} min target</span>
        )}
      </div>
      {problem?.learning_goal && (
        <div className="pa-learning-goal">{problem.learning_goal}</div>
      )}
    </div>

    <div className="pa-problem-scroll">
      <div className="pa-description">
        <p>{problem?.description}</p>
      </div>

      {problem?.hint && (
        <div className="pa-hint-section">
          <button className="pa-hint-toggle" onClick={onToggleHint}>
            Tip {showHint ? "▲" : "▼"}
          </button>
          {showHint && <div className="pa-hint-content">{problem.hint}</div>}
        </div>
      )}

      <VisibleTestCases problem={problem} />

      <PracticeReportBox
        category={reportCategory}
        message={reportMessage}
        notice={reportNotice}
        onCategoryChange={onReportCategoryChange}
        onClose={onCloseReport}
        onMessageChange={onReportMessageChange}
        onSubmit={onReportSubmit}
        onToggle={onReportToggle}
        open={reportOpen}
        submitting={reportSubmitting}
      />

      {sessionAttemptCount >= 3 && !showSolution && (
        <div className="pa-solution-section">
          <p className="pa-solution-prompt">
            You've attempted this problem {sessionAttemptCount} times in this
            session. Need help?
          </p>
          <button className="btn btn-secondary btn-sm" onClick={onRevealSolution}>
            Reveal Solution
          </button>
        </div>
      )}

      {showSolution && problem?.explanation && (
        <div className="pa-solution-display">
          <h4>Solution Explanation</h4>
          <p>{problem.explanation}</p>
          <p className="pa-solution-note">
            Study the solution, then try implementing it yourself on the next
            attempt.
          </p>
        </div>
      )}
    </div>

    <PracticeResultZone
      currentIndex={currentIndex}
      error={error}
      feedback={feedback}
      onClearError={onClearError}
      onContinue={onContinueAccepted}
      onDismissReview={onDismissReview}
      progressStage={progressStage}
      problems={problems}
      reviewingAcceptedCode={reviewingAcceptedCode}
    />

    <PracticeProgressNav
      currentIndex={currentIndex}
      onGoNext={onGoNext}
      onGoPrevious={onGoPrevious}
      onSelectProblem={onSelectProblem}
      problems={problems}
    />
  </aside>
);

export default PracticeProblemPanel;
