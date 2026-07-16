import { memo } from "react";

const ArenaGetReadyScreen = ({ nextRoundNumber }) => (
  <div className="arena-page">
    <div className="get-ready-overlay">
      <div className="get-ready-content">
        <span className="get-ready-icon">⚔️</span>
        <h2>Get Ready!</h2>
        <p>Round {nextRoundNumber} is about to start</p>
        <div className="get-ready-spinner" />
      </div>
    </div>
  </div>
);

const ArenaLoadingScreen = ({ navigating }) => (
  <div className="arena-page">
    <div className="arena-loading">
      <div className="loading-spinner" />
      <p>{navigating ? "Leaving arena..." : "Loading arena..."}</p>
    </div>
  </div>
);

const MemoizedArenaGetReadyScreen = memo(ArenaGetReadyScreen);
const MemoizedArenaLoadingScreen = memo(ArenaLoadingScreen);

export {
  MemoizedArenaGetReadyScreen as ArenaGetReadyScreen,
  MemoizedArenaLoadingScreen as ArenaLoadingScreen,
};
