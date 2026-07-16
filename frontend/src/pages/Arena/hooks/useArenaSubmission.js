import { useCallback, useEffect } from "react";
import { getErrorMessage } from "../../../utils/errorHandling";

const useArenaSubmission = ({
  api,
  socket,
  sessionId,
  userId,
  phaseConstants,
  problem,
  roundData,
  roundDataRef,
  code,
  codeRef,
  phaseRef,
  languageRef,
  hasSubmittedRef,
  pendingSubmissionPollRef,
  idempotencyKeysRef,
  submitLockRef,
  submitHandlerRef,
  language,
  scheduleArenaTimeout,
  clearPendingSubmissionPoll,
  getActiveRoundId,
  applySubmissionResult,
  confirmStarterSubmit,
  isStarterCode,
  setError,
  setResult,
  setRunResult,
  setRunningCode,
  setSubmitting,
  setSubmissionPending,
  setHasSubmitted,
}) => {
  const getCurrentProblemId = useCallback(
    () =>
      problem?.problemId ||
      problem?.problem_id ||
      roundData?.problemId ||
      roundData?.problem_id,
    [problem, roundData],
  );

  const getCurrentRoundId = useCallback(() => {
    const currentRound = roundDataRef.current || roundData;
    return currentRound?.roundId || currentRound?.round_id;
  }, [roundData, roundDataRef]);

  const getStableIdempotencyKey = useCallback(
    (roundId) => {
      const key = `${sessionId}:${roundId}:${userId}`;

      if (!idempotencyKeysRef.current.has(key)) {
        idempotencyKeysRef.current.set(
          key,
          `competitive:${sessionId}:${roundId}:${userId}`,
        );
      }

      return idempotencyKeysRef.current.get(key);
    },
    [sessionId, userId],
  );

  const startSubmissionStatusPoll = useCallback(
    (submissionId, roundId) => {
      clearPendingSubmissionPoll();

      let attempts = 0;
      pendingSubmissionPollRef.current = setInterval(async () => {
        attempts += 1;

        try {
          const response = await api.get(`/api/submissions/${submissionId}/status`);
          const data = response.data.data;

          if (!data || data.status === "pending" || data.status === "queued") {
            if (attempts >= 8) {
              clearPendingSubmissionPoll();
              setResult((prev) =>
                prev?.type === "pending"
                  ? {
                      ...prev,
                      message:
                        "Your submission is still processing. Live updates may be delayed.",
                    }
                  : prev,
              );
            }
            return;
          }

          if (Number(data.roundId || data.round_id || roundId) !== Number(roundId)) {
            return;
          }

          clearPendingSubmissionPoll();
          setSubmissionPending(false);
          setSubmitting(false);
          applySubmissionResult(data.response || data);
        } catch (error) {
          if (error.response?.status === 429 || error.isRateLimitedCooldown) {
            clearPendingSubmissionPoll();
            setResult((prev) =>
              prev?.type === "pending"
                ? {
                    type: "warning",
                    message:
                      error.userMessage ||
                      "Result recovery paused. Try refreshing in a moment.",
                  }
                : prev,
            );
            return;
          }
          if (attempts >= 8) {
            clearPendingSubmissionPoll();
          }
        }
      }, 1500);
    },
    [
      api,
      applySubmissionResult,
      clearPendingSubmissionPoll,
      setResult,
      setSubmissionPending,
      setSubmitting,
    ],
  );

  const handleRunCode = useCallback(async () => {
    if (!code.trim()) {
      setError("Please write some code before running.");
      return;
    }

    if (phaseRef.current !== phaseConstants.CODING) {
      setError("Run is available once coding starts.");
      return;
    }

    const problemId = getCurrentProblemId();
    const roundId = getCurrentRoundId();

    if (!problemId || !roundId) {
      setError("Run is unavailable because this round is still loading.");
      return;
    }

    setRunningCode(true);
    setError("");
    setRunResult(null);

    try {
      const requestRoundId = roundId;

      const response = await api.post("/api/execution/run", {
        context: "competitive",
        problemId,
        roundId,
        code,
        language: language || "cpp",
      });

      if (Number(getActiveRoundId()) !== Number(requestRoundId)) {
        return;
      }

      setRunResult(response.data.data);
    } catch (err) {
      setError(getErrorMessage(err, "Run failed."));
    } finally {
      setRunningCode(false);
    }
  }, [
    api,
    code,
    getActiveRoundId,
    getCurrentProblemId,
    getCurrentRoundId,
    language,
    phaseConstants,
    phaseRef,
    setError,
    setRunResult,
    setRunningCode,
  ]);

  const handleSubmit = useCallback(async () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;

    const roundId = getCurrentRoundId();
    const latestCode = codeRef.current;
    const latestPhase = phaseRef.current;
    const latestLanguage = languageRef.current || "cpp";

    if (!latestCode.trim()) {
      setError("Please write some code before submitting.");
      submitLockRef.current = false;
      return;
    }

    if (latestPhase !== phaseConstants.CODING) {
      setError("Cannot submit during reading phase.");
      submitLockRef.current = false;
      return;
    }

    if (!roundId) {
      setError("Submit is unavailable because this round is still loading.");
      submitLockRef.current = false;
      return;
    }

    if (hasSubmittedRef.current) {
      setError("You have already submitted this round. Waiting for opponent...");
      submitLockRef.current = false;
      return;
    }

    if (isStarterCode(latestCode, latestLanguage)) {
      const confirmed = confirmStarterSubmit
        ? await confirmStarterSubmit()
        : true;
      if (!confirmed) {
        submitLockRef.current = false;
        return;
      }
    }

    setSubmitting(true);
    setError("");
    setResult(null);

    const idempotencyKey = getStableIdempotencyKey(roundId);

    try {
      const response = await api.post("/api/submissions/submit", {
        roundId,
        code: latestCode,
        language: latestLanguage,
        idempotencyKey,
      });

      const res = response.data;

      setHasSubmitted(true);

      if (socket && sessionId) {
        socket.emit("match:submitted", { sessionId, roundId });
      }

      if (res.status === "queued") {
        setSubmissionPending(true);
        setResult({
          type: "pending",
          label: "Running Tests",
          message:
            "Your submission is running against visible and hidden tests.",
        });

        if (res.submissionId) {
          startSubmissionStatusPoll(res.submissionId, roundId);
        }

        return;
      }

      applySubmissionResult(res);
    } catch (err) {
      setError(getErrorMessage(err, "Submission failed."));
      setHasSubmitted(false);
    } finally {
      setSubmitting(false);

      scheduleArenaTimeout(() => {
        submitLockRef.current = false;
      }, 500);
    }
  }, [
    api,
    applySubmissionResult,
    confirmStarterSubmit,
    codeRef,
    getCurrentRoundId,
    getStableIdempotencyKey,
    hasSubmittedRef,
    isStarterCode,
    languageRef,
    phaseConstants,
    phaseRef,
    scheduleArenaTimeout,
    sessionId,
    setError,
    setHasSubmitted,
    setResult,
    setSubmissionPending,
    setSubmitting,
    socket,
    startSubmissionStatusPoll,
  ]);

  useEffect(() => {
    submitHandlerRef.current = handleSubmit;
  }, [handleSubmit, submitHandlerRef]);

  return {
    clearPendingSubmissionPoll,
    handleRunCode,
    handleSubmit,
  };
};

export default useArenaSubmission;
