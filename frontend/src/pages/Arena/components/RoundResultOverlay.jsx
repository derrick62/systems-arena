import { memo } from "react";

const renderLifeHearts = (lives = 0, maxLives = 3) => (
  <span className="life-hearts-large" aria-label={`${lives} lives`}>
    {"❤️".repeat(Math.max(0, lives))}
    {"🖤".repeat(Math.max(0, maxLives - lives))}
  </span>
);

const getLifeChangeClass = (previous, current) => {
  if (previous === undefined || current === undefined) return "";
  if (current < previous) return "life-loss";
  if (current > previous) return "life-gain";
  return "life-stable";
};

const RoundResultOverlay = ({ roundResultData, maxLives, solo }) => (
  <div className="round-result-overlay">
    <div
      className={`round-result-card ${
        roundResultData.isPositive ? "result-won" : "result-lost"
      }`}
    >
      <span className="result-icon">{roundResultData.icon}</span>
      <h2>{roundResultData.title}</h2>

      <div className="round-resolution-details">
        <span className="result-kicker">
          Round {roundResultData.roundNumber} Result
        </span>
        <p className="round-result-label">{roundResultData.label}</p>
        <p className="round-result-reason">{roundResultData.reason}</p>

        <div className="life-change-grid life-change-hearts">
          <div
            className={`life-change-card ${getLifeChangeClass(
              roundResultData.previousMyLives,
              roundResultData.myLives,
            )}`}
          >
            <span>You</span>
            <div className="heart-transition">
              {renderLifeHearts(roundResultData.previousMyLives ?? 0, maxLives)}
              <strong aria-hidden="true">→</strong>
              {renderLifeHearts(roundResultData.myLives ?? 0, maxLives)}
            </div>
            <small>
              {roundResultData.myLives < roundResultData.previousMyLives
                ? "Life lost"
                : "Lives protected"}
            </small>
          </div>

          <div
            className={`life-change-card ${getLifeChangeClass(
              roundResultData.previousOpponentLives,
              roundResultData.opponentLives,
            )}`}
          >
            <span>{solo ? "System" : "Opponent"}</span>
            <div className="heart-transition">
              {renderLifeHearts(
                roundResultData.previousOpponentLives ?? 0,
                maxLives,
              )}
              <strong aria-hidden="true">→</strong>
              {renderLifeHearts(roundResultData.opponentLives ?? 0, maxLives)}
            </div>
            <small>
              {roundResultData.opponentLives <
              roundResultData.previousOpponentLives
                ? "Life taken"
                : "No life lost"}
            </small>
          </div>
        </div>
      </div>

      <p className="round-result-legacy">
        Round {roundResultData.roundNumber}
      </p>
    </div>
  </div>
);

export default memo(RoundResultOverlay);
