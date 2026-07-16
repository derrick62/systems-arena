import { useCallback, useEffect, useRef } from "react";

const useLobbySocket = ({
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
}) => {
  const challengeTimerRef = useRef(null);

  const clearIncomingChallengeTimer = useCallback(() => {
    if (challengeTimerRef.current) {
      clearInterval(challengeTimerRef.current);
      challengeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!socket || !user) return undefined;

    socket.emit("lobby:join", {
      username: user.username,
    });

    const handlePlayers = (playerList) => {
      const otherPlayers = playerList.filter((p) => p.userId !== user.user_id);
      setPlayers(otherPlayers);
      setLoading(false);
    };

    const handleChallengeReceived = (data) => {
      setChallenge(data);
      showToast({
        id: `challenge-${data.challengeId}`,
        type: "info",
        title: "Challenge received",
        message: `${data.fromUsername || "A player"} challenged you in ${data.conceptName || "a random topic"}.`,
        duration: 7000,
      });

      const expirySeconds = Math.floor((data.expiresIn || 30000) / 1000);
      setChallengeSecondsLeft(expirySeconds);
      setChallengeExpirySeconds(expirySeconds);

      clearIncomingChallengeTimer();

      challengeTimerRef.current = setInterval(() => {
        setChallengeSecondsLeft((prev) => {
          if (prev <= 1) {
            clearIncomingChallengeTimer();
            setChallenge(null);
            setChallengeSecondsLeft(null);
            setChallengeExpirySeconds(null);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    };

    const handleChallengeDeclined = (data) => {
      showToast({
        type: "info",
        title: "Challenge declined",
        message: data.message || "The player declined your challenge.",
      });
      setChallengedPlayer(null);
    };

    const handleChallengeFailed = (data) => {
      showToast({
        type: "error",
        title: "Challenge could not be sent",
        message: data.message || "Try another opponent when ready.",
      });
      setChallengedPlayer(null);
    };

    const handleChallengeExpired = (data) => {
      setChallengedPlayer(null);
      showToast({
        type: "info",
        title: "Challenge expired",
        message:
          data.message || "No response received. You can challenge again.",
      });
    };

    const handleStartCountdown = (data) => {
      matchInfoRef.current = {
        opponent: data.opponent,
        opponentId: data.opponentId,
        sessionId: data.sessionId,
        solo: data.solo || false,
      };

      setCountdown({
        opponent: data.opponent,
        solo: data.solo || false,
        seconds: 5,
      });
      showToast({
        id: `match-ready-${data.sessionId}`,
        type: "success",
        title: data.solo ? "Practice match ready" : "Match ready",
        message: data.solo
          ? "Your practice match is starting."
          : `Your match${data.opponent ? ` against ${data.opponent}` : ""} is starting.`,
      });
    };

    const handleMatchError = (data) => {
      showToast({
        type: "error",
        title: "Match error",
        message: data.message || "The match could not be started.",
      });
    };

    socket.on("lobby:players", handlePlayers);
    socket.on("lobby:challenge_received", handleChallengeReceived);
    socket.on("lobby:challenge_declined", handleChallengeDeclined);
    socket.on("lobby:challenge_failed", handleChallengeFailed);
    socket.on("lobby:challenge_expired", handleChallengeExpired);
    socket.on("match:start_countdown", handleStartCountdown);
    socket.on("match:error", handleMatchError);

    const heartbeatTimer = setInterval(() => {
      socket.emit("lobby:heartbeat");
    }, 15000);

    return () => {
      socket.emit("lobby:leave");
      clearInterval(heartbeatTimer);
      socket.off("lobby:players", handlePlayers);
      socket.off("lobby:challenge_received", handleChallengeReceived);
      socket.off("lobby:challenge_declined", handleChallengeDeclined);
      socket.off("lobby:challenge_failed", handleChallengeFailed);
      socket.off("lobby:challenge_expired", handleChallengeExpired);
      socket.off("match:start_countdown", handleStartCountdown);
      socket.off("match:error", handleMatchError);
      clearIncomingChallengeTimer();
    };
  }, [
    clearIncomingChallengeTimer,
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
  ]);

  return {
    clearIncomingChallengeTimer,
  };
};

export default useLobbySocket;
