const PendingChallengeBanner = ({ challengedPlayer }) => (
  <div className="challenge-pending">
    <span className="pending-spinner" />
    <span>
      Waiting for <strong>{challengedPlayer.username}</strong>
      <small>{challengedPlayer.conceptName || "Random topic"}</small>
    </span>
  </div>
);

export default PendingChallengeBanner;
