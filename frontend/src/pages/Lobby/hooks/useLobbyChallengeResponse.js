import { useCallback } from "react";

const useLobbyChallengeResponse = ({
  challenge,
  clearIncomingChallengeTimer,
  setChallenge,
  setChallengeExpirySeconds,
  setChallengeSecondsLeft,
  socket,
}) => {
  const clearChallengeState = useCallback(() => {
    clearIncomingChallengeTimer();
    setChallenge(null);
    setChallengeSecondsLeft(null);
    setChallengeExpirySeconds(null);
  }, [
    clearIncomingChallengeTimer,
    setChallenge,
    setChallengeExpirySeconds,
    setChallengeSecondsLeft,
  ]);

  const handleAcceptChallenge = useCallback(() => {
    if (!challenge) return;

    clearChallengeState();
    socket.emit("lobby:challenge_response", {
      fromUserId: challenge.fromUserId,
      accepted: true,
      conceptId: challenge.conceptId,
      challengeId: challenge.challengeId,
    });
  }, [challenge, clearChallengeState, socket]);

  const handleDeclineChallenge = useCallback(() => {
    if (!challenge) return;

    clearChallengeState();
    socket.emit("lobby:challenge_response", {
      fromUserId: challenge.fromUserId,
      accepted: false,
      challengeId: challenge.challengeId,
    });
  }, [challenge, clearChallengeState, socket]);

  return {
    handleAcceptChallenge,
    handleDeclineChallenge,
  };
};

export default useLobbyChallengeResponse;
