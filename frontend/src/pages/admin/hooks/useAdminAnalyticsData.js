import { useCallback, useEffect, useState } from "react";
import api from "../../../services/api";

export const useAdminAnalyticsData = (canAccess) => {
  const [problems, setProblems] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [decisionData, setDecisionData] = useState(null);
  const [engagementData, setEngagementData] = useState(null);
  const [supportQueue, setSupportQueue] = useState([]);
  const [practiceData, setPracticeData] = useState(null);
  const [rewardData, setRewardData] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchData = useCallback(async () => {
    if (!canAccess) return;

    setLoading(true);

    try {
      const [
        decisionRes,
        engagementRes,
        supportRes,
        probRes,
        overviewRes,
        practiceRes,
        rewardsRes,
      ] = await Promise.all([
        api.get("/api/admin/analytics/decision"),
        api.get("/api/admin/analytics/engagement"),
        api.get("/api/admin/learner-support/queue?limit=8").catch(() => ({ data: { data: [] } })),
        api.get("/api/admin/analytics/problems"),
        api.get("/api/admin/analytics/overview"),
        api.get("/api/admin/analytics/practice"),
        api.get("/api/admin/analytics/rewards"),
      ]);

      setDecisionData(decisionRes.data.data);
      setEngagementData(engagementRes.data.data);
      setSupportQueue(supportRes.data.data || []);
      setProblems(probRes.data.data);
      setOverview(overviewRes.data.data);
      setPracticeData(practiceRes.data.data);
      setRewardData(rewardsRes.data.data);
      setLastUpdated(new Date());
    } catch (err) {
      setError("Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  }, [canAccess]);

  useEffect(() => {
    if (canAccess) fetchData();
  }, [canAccess, fetchData]);

  return {
    decisionData,
    engagementData,
    error,
    fetchData,
    lastUpdated,
    loading,
    overview,
    practiceData,
    problems,
    rewardData,
    setError,
    supportQueue,
  };
};
