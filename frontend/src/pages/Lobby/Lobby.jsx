/**
 * Lobby.jsx - Matchmaking Lobby Page
 * -----------------------------------
 * Shows online players with stats, allows concept selection,
 * and direct challenges. Practice mode is now a separate dedicated space.
 *
 * Phase 2 change: handles lobby:challenge_expired socket event.
 * Previously when a challenge timed out on the server the challenger's UI
 * stayed stuck showing "Waiting for [player]..." with the challenge button
 * disabled indefinitely. Now the expired event clears that state and shows
 * a dismissible notice so the challenger can try again immediately.
 *
 * Also adds a client-side expiry countdown on the incoming challenge card
 * so the receiver sees how long they have to respond before it auto-dismisses.
 */

import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useNotifications } from "../../context/NotificationContext";
import Header from "../../components/Header/Header";
import api from "../../services/api";
import {
  getChallengeExpiryPercent,
  getLobbyPlayerStats,
  getLobbyStateLabel,
} from "./utils/lobbyUtils";
import ChallengeSetupModal from "./components/ChallengeSetupModal";
import IncomingChallengeCard from "./components/IncomingChallengeCard";
import MatchCountdownScreen from "./components/MatchCountdownScreen";
import PendingChallengeBanner from "./components/PendingChallengeBanner";
import PlayerList from "./components/PlayerList";
import useLobbyChallengeResponse from "./hooks/useLobbyChallengeResponse";
import useLobbyChallengeSetup from "./hooks/useLobbyChallengeSetup";
import useLobbyMatchCountdown from "./hooks/useLobbyMatchCountdown";
import useLobbySocket from "./hooks/useLobbySocket";
import "./Lobby.css";

const Lobby = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const { showToast } = useNotifications();

  const [players, setPlayers] = useState([]);
  const [challenge, setChallenge] = useState(null);
  const [challengedPlayer, setChallengedPlayer] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [loading, setLoading] = useState(true);

  // Countdown shown on the incoming challenge card so the receiver knows
  // how long they have left to respond before it auto-dismisses.
  const [challengeSecondsLeft, setChallengeSecondsLeft] = useState(null);
  const [challengeExpirySeconds, setChallengeExpirySeconds] = useState(null);

  const matchInfoRef = useRef(null);

  const { clearIncomingChallengeTimer } = useLobbySocket({
    matchInfoRef,
    setChallenge,
    setChallengeExpirySeconds,
    setChallengeSecondsLeft,
    setChallengedPlayer,
    setCountdown,
    setLoading,
    showToast,
    setPlayers,
    socket,
    user,
  });

  useLobbyMatchCountdown({
    countdown,
    matchInfoRef,
    navigate,
    setCountdown,
  });

  const { handleAcceptChallenge, handleDeclineChallenge } =
    useLobbyChallengeResponse({
      challenge,
      clearIncomingChallengeTimer,
      setChallenge,
      setChallengeExpirySeconds,
      setChallengeSecondsLeft,
      socket,
    });

  const {
    closeChallengeSetup,
    conceptSearch,
    confirmChallenge,
    filteredConcepts,
    openChallengeSetup,
    pendingChallenge,
    readyOnly,
    selectedConcept,
    selectedConceptCount,
    selectedConceptName,
    setConceptSearch,
    setReadyOnly,
    setSelectedConcept,
    showConceptModal,
  } = useLobbyChallengeSetup({
    api,
    setChallengedPlayer,
    socket,
  });

  const { availablePlayers, busyPlayers } = getLobbyPlayerStats(players);
  const lobbyStateLabel = getLobbyStateLabel({
    challengedPlayer,
    challenge,
    connected,
    players,
  });
  const challengeExpiryPercent = getChallengeExpiryPercent({
    challengeExpirySeconds,
    challengeSecondsLeft,
  });

  // ---- Countdown Screen ----
  if (countdown && countdown.seconds > 0) {
    return <MatchCountdownScreen countdown={countdown} />;
  }

  // ---- Main Lobby ----
  return (
    <div className="lobby-page product-page-shell">
      <Header title="Compete" />

      <div className="lobby-container product-container product-stack">
        {/* Lobby Header */}
        <section className="lobby-status-hero learner-mission-panel" aria-label="Live matchmaking status">
          <div className="lobby-hero-main">
            <span className="product-kicker">Live matchmaking</span>
            <h2>Match Lobby</h2>
            <p>
              Join the live pool, choose one available player, pick a topic,
              and send a focused challenge invite.
            </p>
          </div>

          <div className="lobby-state-card">
            <div className="lobby-state-topline">
              <span
                className={`status-dot ${connected ? "connected" : "disconnected"}`}
              />
              <strong>{lobbyStateLabel}</strong>
            </div>
            <div className="lobby-state-grid">
              <span>
                <b>{players.length}</b>
                Online
              </span>
              <span>
                <b>{availablePlayers}</b>
                Available
              </span>
              <span>
                <b>{busyPlayers}</b>
                Busy
              </span>
            </div>
          </div>
        </section>

        {/* Incoming challenge — with expiry countdown */}
        {challenge && (
          <IncomingChallengeCard
            challenge={challenge}
            challengeExpiryPercent={challengeExpiryPercent}
            challengeSecondsLeft={challengeSecondsLeft}
            onAccept={handleAcceptChallenge}
            onDecline={handleDeclineChallenge}
          />
        )}

        {/* Waiting for response */}
        {challengedPlayer && (
          <PendingChallengeBanner challengedPlayer={challengedPlayer} />
        )}

        {/* Player list */}
        <PlayerList
          challengedPlayer={challengedPlayer}
          connected={connected}
          loading={loading}
          onChallengeClick={openChallengeSetup}
          onGoPractice={() => navigate("/practice")}
          players={players}
        />
      </div>

      {/* Concept Selection Modal (Challenge only) */}
      {showConceptModal && (
        <ChallengeSetupModal
          conceptSearch={conceptSearch}
          filteredConcepts={filteredConcepts}
          onClose={closeChallengeSetup}
          onConceptSearchChange={setConceptSearch}
          onConfirm={confirmChallenge}
          onReadyOnlyChange={setReadyOnly}
          onSelectConcept={setSelectedConcept}
          pendingChallenge={pendingChallenge}
          readyOnly={readyOnly}
          selectedConcept={selectedConcept}
          selectedConceptCount={selectedConceptCount}
          selectedConceptName={selectedConceptName}
        />
      )}
    </div>
  );
};

export default Lobby;
