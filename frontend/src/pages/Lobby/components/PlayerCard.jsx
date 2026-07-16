import { Swords } from "lucide-react";

const PlayerCard = ({
  challengeLabel,
  challengeTitle,
  canChallenge,
  isWaitingOnPlayer,
  onChallenge,
  player,
  presenceMeta,
  presenceStatus,
}) => (
  <div
    className={`player-card player-${presenceStatus} ${
      isWaitingOnPlayer ? "is-pending" : ""
    }`}
  >
    <div className="player-info">
      <span className="player-avatar">
        {String(player.username || "?").slice(0, 1).toUpperCase()}
      </span>
      <div className="player-details">
        <div className="player-name-row">
          <span className="player-name">{player.username}</span>
          <span
            className={`player-presence product-status-pill ${presenceMeta.className}`}
          >
            {presenceMeta.label}
          </span>
        </div>
        <div className="player-stat-row">
          <span>{player.total_matches || 0} matches</span>
          <span>{player.wins || 0}W</span>
          <span>
            {player.total_matches > 0 && player.wins !== undefined
              ? `${Math.round((player.wins / player.total_matches) * 100)}% win rate`
              : "new player"}
          </span>
        </div>
      </div>
    </div>
    <button
      className="btn btn-challenge"
      onClick={onChallenge}
      disabled={!canChallenge}
      title={challengeTitle}
    >
      {isWaitingOnPlayer ? null : presenceStatus === "available" ? (
        <Swords size={15} />
      ) : null}
      {challengeLabel}
    </button>
  </div>
);

export default PlayerCard;
