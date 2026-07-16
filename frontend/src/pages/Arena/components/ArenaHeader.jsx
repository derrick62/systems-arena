import { memo } from "react";
import { Flag, Volume2, VolumeX } from "lucide-react";

const formatTime = (seconds) => {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
};

const getTimerColor = (totalTime) => {
  if (totalTime > 30) return "timer-green";
  if (totalTime > 10) return "timer-yellow";
  if (totalTime > 5) return "timer-red";
  return "timer-pulse";
};

const getOpponentStatusText = (opponentStatus) => {
  switch (opponentStatus) {
    case "submitted":
      return "Submitted";
    default:
      return "Coding";
  }
};

const renderHeaderHearts = (lives = 0, maxLives = 3) => (
  <>
    {"❤️".repeat(lives)}
    {"🖤".repeat(Math.max(0, maxLives - lives))}
  </>
);

const ArenaHeader = ({
  phase,
  phaseConstants,
  totalTime,
  readingTime,
  sessionData,
  maxLives,
  solo,
  opponent,
  opponentStatus,
  roundNumber,
  totalRounds,
  muted,
  forfeiting,
  onToggleMute,
  onForfeitClick,
}) => (
  <header className="arena-header">
    <div className="arena-header-left">
      <span className={`timer-display ${getTimerColor(totalTime)}`}>
        {phase === phaseConstants.READING
          ? formatTime(readingTime)
          : formatTime(totalTime)}
      </span>
      <span className={`phase-badge phase-${phase}`}>
        {phase === phaseConstants.READING && "Reading"}
        {phase === phaseConstants.CODING && "Coding"}
        {phase === phaseConstants.ENDED && "Time Up"}
      </span>
    </div>

    <div className="arena-header-center">
      <div className="match-heartbeat">
        <div className="player-heartbeat">
          <span className="lives-hearts">
            {renderHeaderHearts(sessionData?.myLives || 0, maxLives)}
          </span>
          <span className="lives-label">You</span>
        </div>

        <span className="lives-vs">vs</span>

        <div className="player-heartbeat">
          <span className="lives-hearts">
            {renderHeaderHearts(sessionData?.opponentLives || 0, maxLives)}
          </span>
          <span className="lives-label">
            {solo ? "System" : opponent || "Opponent"}
            {!solo && (
              <small className="opponent-state">
                {getOpponentStatusText(opponentStatus)}
              </small>
            )}
          </span>
        </div>
      </div>

      <div className="round-indicator">
        Round {roundNumber || 1}/{totalRounds}
      </div>
    </div>

    <div className="arena-header-right">
      <button
        className="btn-icon btn-mute"
        onClick={onToggleMute}
        title={muted ? "Unmute" : "Mute"}
        aria-label={muted ? "Unmute arena sound" : "Mute arena sound"}
      >
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        <span>{muted ? "Muted" : "Sound"}</span>
      </button>

      <button
        className="btn-icon btn-exit"
        onClick={onForfeitClick}
        title="Forfeit Match"
        disabled={forfeiting}
      >
        <Flag size={16} />
        <span>{forfeiting ? "Forfeiting..." : "Forfeit"}</span>
      </button>
    </div>
  </header>
);

export default memo(ArenaHeader);
