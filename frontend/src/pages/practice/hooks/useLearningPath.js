import { useCallback, useEffect, useState } from "react";
import api from "../../../services/api";

const initialState = {
  learningPath: null,
  overallProgress: 0,
  totalSolved: 0,
  totalProblems: 0,
  nextAction: null,
};

export const useLearningPath = () => {
  const [state, setState] = useState(initialState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLearningPath = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/api/practice/learning-path");
      const data = response.data.data;

      setState({
        learningPath: data.levels,
        overallProgress: data.overallProgress,
        totalSolved: data.totalSolved,
        totalProblems: data.totalProblems,
        nextAction: data.nextAction || null,
      });
    } catch (err) {
      setError("Failed to load learning path.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLearningPath();
  }, [fetchLearningPath]);

  return {
    ...state,
    loading,
    error,
    setError,
    fetchLearningPath,
  };
};
