import FeedbackMessage from "../../../components/FeedbackMessage";
import { PRACTICE_PROGRESS } from "../utils/practiceArenaUtils";
import PracticeFeedbackPanel from "./PracticeFeedbackPanel";

const PracticeResultZone = ({
  currentIndex,
  error,
  feedback,
  onClearError,
  onContinue,
  onDismissReview,
  progressStage,
  problems,
  reviewingAcceptedCode,
}) => (
  <div className="pa-result-zone" aria-live="polite">
    {error ? (
      <FeedbackMessage
        type="error"
        title="Practice action could not continue"
        message={error}
        onDismiss={onClearError}
        compact
      />
    ) : reviewingAcceptedCode ? (
      <FeedbackMessage
        type="success"
        title="Reviewing accepted code"
        message="Your solved code is still in the editor. Review it here, then continue when you are ready."
        actionLabel={
          currentIndex < problems.length - 1 ? "Next Problem" : "Finish Topic"
        }
        onAction={onContinue}
        onDismiss={onDismissReview}
        compact
      />
    ) : progressStage ? (
      <div className="pa-progress-stage" role="status">
        <strong>{PRACTICE_PROGRESS[progressStage]?.label || "Running"}</strong>
        <span>
          {PRACTICE_PROGRESS[progressStage]?.message ||
            "Checking your code."}
        </span>
      </div>
    ) : feedback ? (
      <div className="pa-feedback-anchor">
        <PracticeFeedbackPanel feedback={feedback} />
      </div>
    ) : (
      <div className="pa-result-placeholder">
        <strong>Practice result</strong>
        <span>Run is rehearsal. Submit records the official check here.</span>
      </div>
    )}
  </div>
);

export default PracticeResultZone;
