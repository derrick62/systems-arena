import LoadingSkeleton from "../../../components/LoadingSkeleton/LoadingSkeleton";
import { getPlayerChallengeState } from "../utils/lobbyUtils";
import PlayerCard from "./PlayerCard";

const PlayerList = ({
  challengedPlayer,
  connected,
  loading,
  onChallengeClick,
  onGoPractice,
  players,
}) => (
  <section className="players-section" aria-busy={loading}>
    <div className="players-section-header">
      <div>
        <span className="product-kicker">Opponents</span>
        <h3>
          Players Online ({players.length})
          {!connected && (
            <span className="players-reconnect-inline">Reconnecting</span>
          )}
        </h3>
        <span>
          Challenge one available player at a time. Pending invites expire
          automatically.
        </span>
      </div>
    </div>

    {loading ? (
      <div className="players-loading">
        <LoadingSkeleton variant="list" rows={3} />
      </div>
    ) : players.length === 0 ? (
      <div className="empty-state product-empty-state">
        <h3>No opponents online right now</h3>
        <p>Stay here while others connect, or keep building readiness in practice.</p>
        <div className="empty-actions">
          <button className="btn btn-primary" onClick={onGoPractice}>
            Go to Practice
          </button>
        </div>
      </div>
    ) : (
      <div className="players-list">
        {players.map((player) => {
          const challengeState = getPlayerChallengeState({
            challengedPlayer,
            connected,
            player,
          });

          return (
            <PlayerCard
              key={player.userId}
              {...challengeState}
              onChallenge={() =>
                onChallengeClick(player.userId, player.username)
              }
              player={player}
            />
          );
        })}
      </div>
    )}
  </section>
);

export default PlayerList;
