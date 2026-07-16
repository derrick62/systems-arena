import { useCallback, useEffect, useState } from "react";
import api from "../../../services/api";
import {
  DEFAULT_STATS,
  getApiPayload,
  getRecoveryItems,
  normalizeStats,
} from "../utils/dashboardUtils";

export const useDashboardData = () => {
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [matchHistory, setMatchHistory] = useState([]);
  const [activeMatch, setActiveMatch] = useState(null);
  const [practiceStats, setPracticeStats] = useState(null);
  const [conceptAnalytics, setConceptAnalytics] = useState(null);
  const [recoveryItems, setRecoveryItems] = useState([]);
  const [sharedNextAction, setSharedNextAction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hydrating, setHydrating] = useState(false);
  const [error, setError] = useState("");

  const applySummary = useCallback((summary) => {
    setDashboardSummary(summary);
    setStats(normalizeStats(summary));
    setMatchHistory(summary.matchHistory || summary.recentMatches || []);
    setActiveMatch(summary.activeMatch || null);
    setPracticeStats(summary.practice || summary.practiceStats || null);
    setConceptAnalytics(summary.conceptAnalytics || summary.analytics || null);
    setRecoveryItems(getRecoveryItems(summary));
    setSharedNextAction(summary.nextAction || summary.sharedNextAction || null);
  }, []);

  const fetchDashboardData = useCallback(async ({ silent = false } = {}) => {
    if (silent) setHydrating(true);
    else setLoading(true);

    setError("");

    try {
      try {
        const summaryResponse = await api.getDeduped("/api/dashboard/summary");
        applySummary(getApiPayload(summaryResponse));
        return;
      } catch (summaryError) {
        // Older deployments may not have /api/dashboard/summary yet.
        // Fall back to the previous progress + active-match flow.
      }

      const [progressResponse, activeMatchResponse] = await Promise.all([
        api.getDeduped("/api/auth/progress"),
        api.getDeduped("/api/auth/active-match"),
      ]);

      const progress = getApiPayload(progressResponse);

      setDashboardSummary(progress);
      setStats(normalizeStats(progress));
      setMatchHistory(progress.matchHistory || progress.recentMatches || []);
      setActiveMatch(getApiPayload(activeMatchResponse) || null);
      setPracticeStats(progress.practice || progress.practiceStats || null);
      setRecoveryItems(getRecoveryItems(progress));
      setSharedNextAction(progress.nextAction || progress.sharedNextAction || null);

      try {
        const analyticsResponse = await api.getDeduped("/api/analytics/concepts");
        setConceptAnalytics(getApiPayload(analyticsResponse));
      } catch (analyticsError) {
        setConceptAnalytics(progress.conceptAnalytics || null);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard data:", err);
      setError("Failed to load dashboard data. Please try refreshing.");
    } finally {
      setLoading(false);
      setHydrating(false);
    }
  }, [applySummary]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  return {
    activeMatch,
    conceptAnalytics,
    dashboardSummary,
    error,
    fetchDashboardData,
    hydrating,
    loading,
    matchHistory,
    practiceStats,
    recoveryItems,
    setActiveMatch,
    setError,
    sharedNextAction,
    stats,
  };
};
