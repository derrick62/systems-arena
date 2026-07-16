import Header from "../../../components/Header/Header";

const MatchCountdownScreen = ({ countdown }) => (
  <div className="lobby-page lobby-countdown-page product-page-shell">
    <Header title="Compete" />
    <div className="lobby-countdown-card">
      <span className="product-kicker">Match locked</span>
      <h2>Match Found</h2>
      <p className="lobby-matchup">
        {countdown.solo ? "Practice Mode" : `You vs ${countdown.opponent}`}
      </p>
      <div className="lobby-timer" aria-live="polite">
        <span className="timer-number">{countdown.seconds}</span>
        <span className="timer-label">Starting in</span>
      </div>
    </div>
  </div>
);

export default MatchCountdownScreen;
