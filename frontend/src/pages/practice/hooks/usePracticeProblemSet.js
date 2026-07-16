import { useCallback, useEffect } from "react";
import {
  buildPracticeResumeKey,
  choosePracticeResumeIndex,
  getPracticeStarterCode,
  getProblemStatus,
} from "../utils/practiceArenaUtils";

const usePracticeProblemSet = ({
  api,
  conceptId,
  userId,
  recoveryProblemId,
  problems,
  currentIndex,
  languageRef,
  problemStartedAtRef,
  setAttemptCount,
  setCode,
  setConcept,
  setCurrentIndex,
  setError,
  setFeedback,
  setLanguage,
  setLoading,
  setProblem,
  setReviewingAcceptedCode,
  setRewardEvents,
  setRunResult,
  setSessionAttemptCount,
  setShowCompletion,
  setShowHint,
  setShowSolution,
  setProblems,
}) => {
  const getResumeKey = useCallback(
    () => buildPracticeResumeKey(userId, conceptId),
    [conceptId, userId],
  );

  const fetchProblems = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get(`/api/practice/problems/${conceptId}`);
      const fetchedProblems = response.data.data.problems || [];

      setConcept(response.data.data.concept);
      setProblems(fetchedProblems);

      if (fetchedProblems.length > 0) {
        setCurrentIndex(
          choosePracticeResumeIndex(fetchedProblems, {
            recoveryProblemId,
            savedProblemId: localStorage.getItem(getResumeKey()),
          }),
        );
      }
    } catch (err) {
      setError("Failed to load problems.");
    } finally {
      setLoading(false);
    }
  }, [
    api,
    conceptId,
    getResumeKey,
    recoveryProblemId,
    setConcept,
    setCurrentIndex,
    setError,
    setLoading,
    setProblems,
  ]);

  const loadProblem = useCallback(
    async (problemId) => {
      setLoading(true);
      setFeedback(null);
      setRewardEvents([]);
      setRunResult(null);
      setShowHint(false);
      setReviewingAcceptedCode(false);
      setShowCompletion(false);
      setShowSolution(false);
      setSessionAttemptCount(0);

      try {
        const response = await api.get(`/api/practice/problem/${problemId}`);
        const problemData = response.data.data.problem;

        setProblem(problemData);
        problemStartedAtRef.current = Date.now();
        setAttemptCount(problemData.user_progress?.attempts || 0);

        if (problemData.user_progress?.accepted_code) {
          setCode(problemData.user_progress.accepted_code);
          if (problemData.user_progress.accepted_language) {
            setLanguage(problemData.user_progress.accepted_language);
          }
        } else if (
          problemData.practice_type === "guided" &&
          problemData.guided_template
        ) {
          setCode(problemData.guided_template);
        } else {
          setCode(getPracticeStarterCode(languageRef.current || "cpp"));
        }
      } catch (err) {
        setError("Failed to load problem.");
      } finally {
        setLoading(false);
      }
    },
    [
      api,
      languageRef,
      problemStartedAtRef,
      setAttemptCount,
      setCode,
      setError,
      setFeedback,
      setLanguage,
      setLoading,
      setProblem,
      setReviewingAcceptedCode,
      setRewardEvents,
      setRunResult,
      setSessionAttemptCount,
      setShowCompletion,
      setShowHint,
      setShowSolution,
    ],
  );

  useEffect(() => {
    if (conceptId) {
      fetchProblems();
    }
  }, [conceptId, fetchProblems, recoveryProblemId]);

  useEffect(() => {
    if (problems.length > 0 && currentIndex < problems.length) {
      loadProblem(problems[currentIndex].problem_id);
    }
  }, [currentIndex, loadProblem, problems]);

  useEffect(() => {
    if (!conceptId || !problems.length || currentIndex >= problems.length) {
      return;
    }

    const currentProblem = problems[currentIndex];
    const nextUnanswered = problems.find(
      (item) => getProblemStatus(item) !== "solved",
    );

    if (getProblemStatus(currentProblem) !== "solved") {
      localStorage.setItem(getResumeKey(), currentProblem.problem_id);
    } else if (nextUnanswered) {
      localStorage.setItem(getResumeKey(), nextUnanswered.problem_id);
    } else {
      localStorage.removeItem(getResumeKey());
    }
  }, [conceptId, currentIndex, getResumeKey, problems]);

  return {
    fetchProblems,
    loadProblem,
  };
};

export default usePracticeProblemSet;
