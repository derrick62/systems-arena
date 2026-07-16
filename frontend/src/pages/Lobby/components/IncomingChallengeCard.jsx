import { Check, X } from "lucide-react";

const IncomingChallengeCard = ({
  challenge,
  challengeExpiryPercent,
  challengeSecondsLeft,
  onAccept,
  onDecline,
}) => (
  <div className="challenge-notification" role="status" aria-live="polite">
    <div className="challenge-request-main">
      <span className="challenge-avatar">
        {String(challenge.fromUsername || "P").slice(0, 1).toUpperCase()}
      </span>
      <div>
        <span className="challenge-kicker">Incoming Challenge</span>
        <h3>{challenge.fromUsername} wants to compete</h3>
        <p>
          Accepting locks both players into the selected topic and starts the
          arena countdown.
        </p>
      </div>
    </div>
    <div className="challenge-concept-summary">
      <span>Topic</span>
      <strong>{challenge.conceptName || "Random topic"}</strong>
      {!challenge.conceptName && (
        <small>The arena will choose an available competitive problem.</small>
      )}
    </div>
    {challengeSecondsLeft !== null && (
      <div className="challenge-expiry-row">
        <span>
          Expires in <strong>{challengeSecondsLeft}s</strong>
        </span>
        <div className="challenge-expiry-track" aria-hidden="true">
          <div style={{ width: `${challengeExpiryPercent}%` }} />
        </div>
      </div>
    )}
    <div className="challenge-actions">
      <button className="btn btn-primary btn-sm" onClick={onAccept}>
        <Check size={15} />
        Accept
      </button>
      <button className="btn btn-secondary btn-sm" onClick={onDecline}>
        <X size={15} />
        Decline
      </button>
    </div>
  </div>
);

export default IncomingChallengeCard;
