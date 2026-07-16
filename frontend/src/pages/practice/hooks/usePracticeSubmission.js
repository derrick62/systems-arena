import { useCallback, useEffect } from "react";
import { getErrorMessage } from "../../../utils/errorHandling";

const usePracticeSubmission = ({
  api,
  problem,
  problems,
  currentIndex,
  code,
  language,
  codeRef,
  problemRef,
  languageRef,
  problemStartedAtRef,
  submitHandlerRef,
  submitLockRef,
  setAllSolved,
  setAttemptCount,
  setCelebrating,
  setError,
  setFeedback,
  setProgressStage,
  setProblems,
  setReviewingAcceptedCode,
  setRewardEvents,
  setRunResult,
  setRunningCode,
  setSessionAttemptCount,
  setShowMiniCelebration,
  setSubmitting,
}) => {
  const handleRunCode = useCallback(async () => {
    if (!code.trim()) {
      setError("Please write some code before running.");
      return;
    }

    if (!problem?.problem_id) {
      setError("Run is unavailable because this problem is still loading.");
      return;
    }

    setRunningCode(true);
    setProgressStage("compiling");
    setError("");
    setRunResult(null);

    try {
      window.setTimeout(
        () => setProgressStage((stage) => (stage ? "running" : stage)),
        180,
      );
      const response = await api.post("/api/execution/run", {
        context: "practice",
        problemId: problem.problem_id,
        code,
        language: language || "cpp",
      });

      setProgressStage("judging");
      setRunResult(response.data.data);
    } catch (err) {
      setError(getErrorMessage(err, "Run failed."));
    } finally {
      setRunningCode(false);
      window.setTimeout(() => setProgressStage(null), 250);
    }
  }, [
    api,
    code,
    language,
    problem,
    setError,
    setProgressStage,
    setRunResult,
    setRunningCode,
  ]);

  const handleSubmit = useCallback(async () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;

    const latestCode = codeRef.current;
    const latestProblem = problemRef.current;
    const latestLanguage = languageRef.current || "cpp";

    if (!latestCode.trim()) {
      setError("Please write some code before submitting.");
      submitLockRef.current = false;
      return;
    }

    if (!latestProblem?.problem_id) {
      setError("Submit is unavailable because this problem is still loading.");
      submitLockRef.current = false;
      return;
    }

    setSubmitting(true);
    setProgressStage("compiling");
    setError("");
    setFeedback(null);
    setReviewingAcceptedCode(false);

    try {
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - problemStartedAtRef.current) / 1000),
      );
      window.setTimeout(
        () => setProgressStage((stage) => (stage ? "running" : stage)),
        180,
      );
      const response = await api.post("/api/practice/submit", {
        problemId: latestProblem.problem_id,
        code: latestCode,
        language: latestLanguage,
        timeSpentSeconds: durationSeconds,
      });

      setProgressStage("judging");
      const result = response.data.data;
      setFeedback(result.feedback);
      setRewardEvents(result.rewards || []);

      if (result.correct) {
        const updatedProblems = problems.map((p, i) =>
          i === currentIndex
            ? { ...p, user_progress: { ...p.user_progress, status: "solved" } }
            : p,
        );
        setProblems(updatedProblems);

        const allNowSolved = updatedProblems.every(
          (p) => p.user_progress?.status === "solved",
        );
        if (allNowSolved) {
          setAllSolved(true);
        }

        setCelebrating(true);
        setShowMiniCelebration(true);
      } else {
        setAttemptCount((prev) => prev + 1);
        setSessionAttemptCount((prev) => prev + 1);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Submission failed."));
    } finally {
      setSubmitting(false);
      window.setTimeout(() => setProgressStage(null), 250);
      window.setTimeout(() => {
        submitLockRef.current = false;
      }, 300);
    }
  }, [
    api,
    codeRef,
    currentIndex,
    languageRef,
    problemRef,
    problemStartedAtRef,
    problems,
    setAllSolved,
    setAttemptCount,
    setCelebrating,
    setError,
    setFeedback,
    setProblems,
    setProgressStage,
    setReviewingAcceptedCode,
    setRewardEvents,
    setSessionAttemptCount,
    setShowMiniCelebration,
    setSubmitting,
    submitLockRef,
  ]);

  useEffect(() => {
    submitHandlerRef.current = handleSubmit;
  }, [handleSubmit, submitHandlerRef]);

  return {
    handleRunCode,
    handleSubmit,
  };
};

export default usePracticeSubmission;
