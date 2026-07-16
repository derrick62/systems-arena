import {
  getFeedbackClass,
  getFeedbackStatus,
} from "../utils/practiceArenaUtils";

const PracticeFeedbackPanel = ({ feedback }) => {
  if (!feedback) return null;

  return (
    <div className={`pa-feedback-panel ${getFeedbackClass(feedback)}`}>
      <div className="pa-feedback-header">
        <div>
          <span className="pa-feedback-kicker">Practice Result</span>
          <h3>{feedback.title}</h3>
        </div>
        <span className="pa-feedback-status">
          {getFeedbackStatus(feedback)}
        </span>
      </div>
      <p className="pa-feedback-message">{feedback.message}</p>
      {feedback.details && (
        <pre className="pa-feedback-details">{feedback.details}</pre>
      )}
      {feedback.hint && <p className="pa-feedback-hint">{feedback.hint}</p>}
      {feedback.hintLocked && (
        <p className="pa-feedback-hint">
          Hint locked for this readiness level. Try naming the pattern before
          changing code.
        </p>
      )}
      {feedback.explanation && (
        <p className="pa-feedback-explanation">{feedback.explanation}</p>
      )}
      {feedback.nextStep && (
        <div className="pa-feedback-next">
          <strong>Next step</strong>
          <span>{feedback.nextStep}</span>
        </div>
      )}
      {feedback.guidance?.beforeSubmit?.length > 0 &&
        feedback.type !== "correct" && (
          <ul className="pa-feedback-guidance">
            {feedback.guidance.beforeSubmit.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
    </div>
  );
};

export default PracticeFeedbackPanel;
