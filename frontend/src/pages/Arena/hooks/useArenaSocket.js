import { useEffect, useRef } from "react";

const useLatestRef = (value) => {
  const ref = useRef(value);

  useEffect(() => {
    ref.current = value;
  }, [value]);

  return ref;
};

const useArenaSocket = ({
  socket,
  sessionId,
  connected,
  connectionStatus,
  sessionStatus,
  userId,
  sounds,
  eventMatchesCurrentSession,
  eventMatchesCurrentRound,
  clearPendingSubmissionPoll,
  clearRoundRecoveryPoll,
  handleForfeitEvent,
  handleRoundEnded,
  applySubmissionResult,
  fetchMatchState,
  processedRoundIds,
  setOpponentStatus,
  setReconnectNotice,
  setSubmitting,
  setSubmissionPending,
  setResult,
  setStateUpdateLocked,
  setError,
  scheduleArenaTimeout,
  submissionProgressCopy,
}) => {
  const handleRoundEndedRef = useLatestRef(handleRoundEnded);
  const applySubmissionResultRef = useLatestRef(applySubmissionResult);
  const fetchMatchStateRef = useLatestRef(fetchMatchState);

  useEffect(() => {
    if (!socket || !sessionId) return undefined;
    if (sessionStatus === "completed") return undefined;

    socket.emit("match:join_room", { sessionId });
    console.log(`Arena: joined room for session ${sessionId}`);

    const handleOpponentSubmitted = (data) => {
      if (!eventMatchesCurrentSession(data) || !eventMatchesCurrentRound(data)) {
        return;
      }

      setOpponentStatus("submitted");
      sounds.opponentSubmitted();
    };

    const handleSubmissionSocketResult = (res) => {
      if (!eventMatchesCurrentSession(res) || !eventMatchesCurrentRound(res)) {
        return;
      }

      clearPendingSubmissionPoll();
      setSubmitting(false);
      setSubmissionPending(false);
      applySubmissionResultRef.current?.(res);
    };

    const handleSubmissionProgress = (event) => {
      if (!eventMatchesCurrentRound(event)) return;

      const copy = submissionProgressCopy[event.stage] || {
        label: "Running Tests",
        message: event.message || "Your submission is being processed.",
      };

      setSubmissionPending(event.stage !== "complete" && event.stage !== "failed");
      setResult({
        type: event.stage === "failed" ? "error" : "pending",
        label: copy.label,
        message: event.message || copy.message,
        stage: event.stage,
      });
    };

    const handleOpponentDisconnected = (data) => {
      if (!eventMatchesCurrentSession(data)) return;

      if (data.userId !== userId) {
        setReconnectNotice("Opponent disconnected. Waiting for reconnect...");
      }
    };

    const handleOpponentReconnected = (data) => {
      if (!eventMatchesCurrentSession(data)) return;

      if (data.userId !== userId) {
        setReconnectNotice("Opponent reconnected.");
        scheduleArenaTimeout(() => setReconnectNotice(""), 2000);
      }
    };

    const handleOpponentForfeited = (data) => {
      handleForfeitEvent(data);
    };

    const handleRoundEndedSocket = (data) => {
      if (!eventMatchesCurrentSession(data)) return;

      if (processedRoundIds.current.has(data.roundId)) {
        return;
      }

      if (!eventMatchesCurrentRound(data)) {
        return;
      }

      processedRoundIds.current.add(data.roundId);
      setStateUpdateLocked(true);
      clearRoundRecoveryPoll();
      handleRoundEndedRef.current?.(data);
    };

    const handleMatchError = (data) => {
      setError(data.message || "An error occurred in the match");
    };

    socket.on("match:opponent_submitted", handleOpponentSubmitted);
    socket.on("submission:progress", handleSubmissionProgress);
    socket.on("submission:result", handleSubmissionSocketResult);
    socket.on("match:opponent_disconnected", handleOpponentDisconnected);
    socket.on("match:opponent_reconnected", handleOpponentReconnected);
    socket.on("match:opponent_forfeited", handleOpponentForfeited);
    socket.on("match:forfeited", handleOpponentForfeited);
    socket.on("match:round_ended", handleRoundEndedSocket);
    socket.on("match:error", handleMatchError);

    return () => {
      socket.off("match:opponent_submitted", handleOpponentSubmitted);
      socket.off("submission:progress", handleSubmissionProgress);
      socket.off("submission:result", handleSubmissionSocketResult);
      socket.off("match:opponent_disconnected", handleOpponentDisconnected);
      socket.off("match:opponent_reconnected", handleOpponentReconnected);
      socket.off("match:opponent_forfeited", handleOpponentForfeited);
      socket.off("match:forfeited", handleOpponentForfeited);
      socket.off("match:round_ended", handleRoundEndedSocket);
      socket.off("match:error", handleMatchError);
    };
  }, [
    socket,
    sessionId,
    sessionStatus,
    userId,
    sounds,
    eventMatchesCurrentSession,
    eventMatchesCurrentRound,
    clearPendingSubmissionPoll,
    clearRoundRecoveryPoll,
    handleForfeitEvent,
    scheduleArenaTimeout,
    submissionProgressCopy,
    processedRoundIds,
    setError,
    setOpponentStatus,
    setReconnectNotice,
    setResult,
    setStateUpdateLocked,
    setSubmitting,
    setSubmissionPending,
  ]);

  useEffect(() => {
    if (!socket || !sessionId || !connected) return;
    if (sessionStatus === "completed") return;

    socket.emit("match:join_room", { sessionId });
    fetchMatchStateRef.current?.({ force: true, clearRun: false });
  }, [socket, sessionId, connected, connectionStatus, sessionStatus]);
};

export default useArenaSocket;
