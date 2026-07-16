import { useCallback, useEffect } from "react";
import { getStarterCode } from "../utils/languageTemplates";
import { writeStoredArenaContext } from "../utils/arenaStorage";

const useArenaMatchRecovery = ({
  api,
  navigate,
  sessionId,
  opponent,
  solo,
  language,
  maxLives,
  totalRounds,
  stateUpdateLocked,
  codeRef,
  roundDataRef,
  scheduleArenaTimeout,
  applyServerNow,
  calculateTimeRemaining,
  resetTimerTick,
  clearPendingSubmissionPoll,
  setArenaContext,
  setMaxLives,
  setTotalRounds,
  setSessionData,
  setRoundData,
  setProblem,
  setRunResult,
  setCode,
  setHasSubmitted,
  setSubmissionPending,
  setSubmitting,
  setResult,
  setOpponentStatus,
  setLoading,
  setShouldRenderEditor,
  setError,
}) => {
  const applyMatchStateData = useCallback(
    (data, options = {}) => {
      if (!data) return;

      const { resetCode = false, clearRun = true } = options;

      if (data.serverNow) {
        applyServerNow(data.serverNow);
      }

      const meta = data.meta || {};
      const nextMaxLives =
        data.session?.maxLives || meta.maxLives || maxLives || 3;
      const nextTotalRounds =
        data.session?.totalRounds ||
        data.round?.totalRounds ||
        meta.totalRounds ||
        totalRounds ||
        5;

      setMaxLives(nextMaxLives);
      setTotalRounds(nextTotalRounds);

      const incomingRoundId = data.round?.roundId || data.round?.round_id || null;
      const previousRoundId =
        roundDataRef.current?.roundId || roundDataRef.current?.round_id || null;
      const changedRound = incomingRoundId && incomingRoundId !== previousRoundId;

      setSessionData(data.session);
      setRoundData(data.round);
      setProblem(data.problem);

      if (clearRun) {
        setRunResult(null);
      }

      if (resetCode || changedRound || !codeRef.current.trim()) {
        setCode(getStarterCode(language));
        setHasSubmitted(false);
        setSubmissionPending(false);
        setSubmitting(false);
        setResult(null);
        setOpponentStatus("coding");
        resetTimerTick();
        clearPendingSubmissionPoll();
      }

      if (data.round?.time) {
        calculateTimeRemaining(data.round.time);
      }

      if (data.session?.sessionId || data.session?.session_id) {
        const storedContext = {
          sessionId: data.session.sessionId || data.session.session_id,
          opponent,
          solo: Boolean(data.session.solo ?? solo),
        };

        writeStoredArenaContext(storedContext);
        setArenaContext((prev) => ({ ...prev, ...storedContext }));
      }

      setLoading(false);
      setShouldRenderEditor(Boolean(data.round));
    },
    [
      applyServerNow,
      calculateTimeRemaining,
      clearPendingSubmissionPoll,
      codeRef,
      language,
      maxLives,
      opponent,
      resetTimerTick,
      roundDataRef,
      setArenaContext,
      setCode,
      setHasSubmitted,
      setLoading,
      setMaxLives,
      setOpponentStatus,
      setProblem,
      setResult,
      setRoundData,
      setRunResult,
      setSessionData,
      setShouldRenderEditor,
      setSubmitting,
      setSubmissionPending,
      setTotalRounds,
      solo,
      totalRounds,
    ],
  );

  const fetchMatchState = useCallback(
    async (options = {}) => {
      if (stateUpdateLocked && !options.force) {
        return;
      }

      try {
        if (!sessionId) {
          const activeResponse = await api.get("/api/match/active");
          const activeData = activeResponse.data.data;

          if (!activeData?.active || !activeData?.sessionId) {
            setError("No active match found. Returning to dashboard...");
            setLoading(false);
            scheduleArenaTimeout(
              () => navigate("/dashboard", { replace: true }),
              1500,
            );
            return;
          }

          const recoveredContext = {
            sessionId: activeData.sessionId,
            opponent: activeData.session?.opponentName || "Opponent",
            solo: Boolean(activeData.solo || activeData.session?.solo),
          };

          writeStoredArenaContext(recoveredContext);
          setArenaContext(recoveredContext);
          applyMatchStateData(activeData, { resetCode: true });
          return;
        }

        const response = await api.get(`/api/match/${sessionId}/state`);
        const data = response.data.data;

        applyMatchStateData(data, options);
      } catch (err) {
        setError("Failed to load arena. Returning to dashboard...");
        setLoading(false);
        scheduleArenaTimeout(
          () => navigate("/dashboard", { replace: true }),
          2500,
        );
      }
    },
    [
      api,
      applyMatchStateData,
      navigate,
      scheduleArenaTimeout,
      sessionId,
      setArenaContext,
      setError,
      setLoading,
      stateUpdateLocked,
    ],
  );

  useEffect(() => {
    fetchMatchState({ resetCode: true });
  }, [fetchMatchState]);

  return {
    applyMatchStateData,
    fetchMatchState,
  };
};

export default useArenaMatchRecovery;
