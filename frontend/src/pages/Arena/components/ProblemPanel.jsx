import { memo } from "react";
import FeedbackMessage from "../../../components/FeedbackMessage";
import VisibleTestCases from "../../../components/VisibleTestCases";

const ProblemPanel = ({
  problem,
  phase,
  phaseConstants,
  readingTime,
  connected,
  reconnectNotice,
  error,
  result,
  submissionResultPanel,
  onDismissError,
}) => (
  <aside className="arena-problem">
    <span className="problem-kicker">{problem?.concept || "Problem"}</span>
    <h2 className="problem-title">{problem?.title || "Loading..."}</h2>

    <div className="problem-meta-row">
      <span
        className={`difficulty-badge difficulty-${problem?.difficulty?.toLowerCase()}`}
      >
        {problem?.difficulty || "Medium"}
      </span>
      <span>{problem?.points || 100} pts</span>
      <span>
        {Math.round((problem?.estimated_time_sec || 300) / 60)} min target
      </span>
    </div>

    {problem?.tags?.length > 0 && (
      <div className="problem-tags">
        {problem.tags.slice(0, 4).map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>
    )}

    <div className="problem-scroll">
      <div className="problem-description">
        <p>{problem?.description}</p>
      </div>

      {phase === phaseConstants.READING && (
        <div className="reading-notice">
          <span>
            Coding starts in <strong>{readingTime}s</strong>
          </span>
        </div>
      )}

      <VisibleTestCases problem={problem} />
    </div>

    <div className="problem-feedback-zone" aria-live="polite">
      {!connected ? (
        <FeedbackMessage
          type="warning"
          title="Reconnecting"
          message="Live match updates may be delayed. The arena will recover state automatically when the socket reconnects."
          compact
        />
      ) : reconnectNotice ? (
        <FeedbackMessage
          type="warning"
          title="Connection changed"
          message={reconnectNotice}
          compact
        />
      ) : error ? (
        <FeedbackMessage
          type="error"
          title="Arena action could not continue"
          message={error}
          onDismiss={onDismissError}
          compact
        />
      ) : result ? (
        <div className={`problem-official-result feedback-${result.type}`}>
          {submissionResultPanel}
        </div>
      ) : (
        <div className="problem-feedback-placeholder">
          <strong>Official submission result</strong>
          <span>Your Submit outcome appears here.</span>
        </div>
      )}
    </div>
  </aside>
);

export default memo(ProblemPanel);
