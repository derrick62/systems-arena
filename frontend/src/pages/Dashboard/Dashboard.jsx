/**
 * Dashboard.jsx - Main Dashboard Page
 * -----------------------------------
 * Decluttered player cockpit:
 * - Hero owns the current mission/state.
 * - Stats bar owns raw player numbers.
 * - One adaptive "Your Next Move" card owns the primary action.
 * - Secondary panels only add interpretation, not repeated stats.
 */

import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header/Header";
import ConfirmModal from "../../components/ConfirmModal";
import DashboardEmptyState from "./components/DashboardEmptyState";
import DashboardHero from "./components/DashboardHero";
import DashboardNextMoveCard from "./components/DashboardNextMoveCard";
import DashboardSecondaryPanels from "./components/DashboardSecondaryPanels";
import { DashboardErrorAlert, DashboardLoadingState } from "./components/DashboardShell";
import DashboardStatsBar from "./components/DashboardStatsBar";
import { useDashboardData } from "./hooks/useDashboardData";
import { getDashboardViewModel } from "./utils/dashboardUtils";
import api from "../../services/api";
import "./Dashboard.css";

const Dashboard = () => {
  const navigate = useNavigate();
  const [showForfeitConfirm, setShowForfeitConfirm] = useState(false);
  const {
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
  } = useDashboardData();

  const viewModel = useMemo(
    () =>
      getDashboardViewModel({
        activeMatch,
        conceptAnalytics,
        dashboardSummary,
        matchHistory,
        practiceStats,
        recoveryItems,
        sharedNextAction,
        stats,
      }),
    [
      activeMatch,
      conceptAnalytics,
      dashboardSummary,
      matchHistory,
      practiceStats,
      recoveryItems,
      sharedNextAction,
      stats,
    ],
  );

  const startMatch = () => navigate("/lobby");
  const startPractice = () => navigate("/practice");
  const followNextAction = (action = sharedNextAction) => navigate(action?.route || "/practice");
  const startRecovery = (item = viewModel.primaryRecovery) => navigate(item?.route || "/practice");
  const refreshDashboard = () => fetchDashboardData({ silent: true });

  const rejoinActiveMatch = () => {
    if (!activeMatch) return;

    navigate("/arena", {
      state: {
        sessionId: activeMatch.sessionId,
        opponent: activeMatch.opponent,
        solo: activeMatch.solo,
      },
    });
  };

  const handleForfeitActive = () => setShowForfeitConfirm(true);

  const confirmForfeitActive = async () => {
    if (!activeMatch) return;

    setShowForfeitConfirm(false);

    try {
      await api.post(`/api/match/${activeMatch.sessionId}/forfeit`);
      setActiveMatch(null);
      fetchDashboardData({ silent: true });
    } catch (err) {
      setError("Failed to forfeit match.");
    }
  };

  const nextAction = activeMatch
    ? {
        label: "Rejoin live match",
        detail: `Round ${activeMatch.currentRound}/${activeMatch.totalRounds}`,
        action: rejoinActiveMatch,
        tone: "live",
      }
    : viewModel.primaryRecovery
      ? {
          label: `Recover ${viewModel.primaryRecovery.conceptName || "weak area"}`,
          detail: viewModel.primaryRecovery.reason || "Repair the weakest signal before pushing forward.",
          action: () => startRecovery(viewModel.primaryRecovery),
          tone: "recovery",
        }
      : sharedNextAction
        ? {
            label: sharedNextAction.label || "Continue training",
            detail: sharedNextAction.reason || sharedNextAction.detail || "Follow the next recommended step.",
            action: () => followNextAction(sharedNextAction),
            tone: "training",
          }
        : viewModel.readinessScore >= 60
          ? {
              label: "Find a ranked match",
              detail: `${viewModel.readinessLabel} · ${viewModel.currentTier.name}`,
              action: startMatch,
              tone: "compete",
            }
          : {
              label: `Continue mastering ${viewModel.trainingFocus}`,
              detail:
                viewModel.attemptedPractice > 0
                  ? `${practiceStats?.solved || 0} solved · ${viewModel.readinessLabel}`
                  : "Start your readiness path.",
              action: startPractice,
              tone: "practice",
            };

  return (
    <div className="dashboard-page product-page-shell">
      <Header title="Dashboard" onRefresh={refreshDashboard} />

      <div className="dashboard-container product-container product-stack">
        <ConfirmModal
          open={showForfeitConfirm}
          title="Forfeit Match"
          message="Forfeit this match? It will count as a loss."
          details={
            activeMatch
              ? [
                  {
                    label: "Round",
                    value: `${activeMatch.currentRound}/${activeMatch.totalRounds}`,
                  },
                  { label: "Lives", value: activeMatch.myLives },
                ]
              : []
          }
          confirmLabel="Forfeit Match"
          variant="danger"
          onConfirm={confirmForfeitActive}
          onCancel={() => setShowForfeitConfirm(false)}
        />

        {loading ? (
          <DashboardLoadingState />
        ) : (
          <>
            <DashboardHero
              activeMatch={activeMatch}
              heroDescription={viewModel.heroDescription}
              heroTone={viewModel.heroTone}
              nextAction={nextAction}
              onForfeit={handleForfeitActive}
            />

            <DashboardErrorAlert error={error} onDismiss={() => setError("")} />

            {viewModel.isEmptyState ? (
              <DashboardEmptyState
                onStartMatch={startMatch}
                onStartPractice={startPractice}
              />
            ) : (
              <>
                <DashboardStatsBar
                  hydrating={hydrating}
                  readinessTone={viewModel.readinessTone}
                  recentForm={viewModel.recentForm}
                  recentWins={viewModel.recentWins}
                  statsBarItems={viewModel.statsBarItems}
                />

                <section className="dashboard-body-grid">
                  <main className="dashboard-main-stack">
                    <DashboardNextMoveCard
                      nextAction={nextAction}
                      nextMilestone={viewModel.nextMilestone}
                      primaryRecovery={viewModel.primaryRecovery}
                      readinessScore={viewModel.readinessScore}
                      recoveryItems={recoveryItems}
                      sharedNextAction={sharedNextAction}
                      trainingFocus={viewModel.trainingFocus}
                      onFollowNextAction={followNextAction}
                      onStartRecovery={startRecovery}
                    />

                    <DashboardSecondaryPanels
                      currentTier={viewModel.currentTier}
                      focusArea={viewModel.focusArea}
                      nextTier={viewModel.nextTier}
                      recommendedCount={viewModel.recommendedCount}
                      stats={stats}
                      tierProgress={viewModel.tierProgress}
                    />
                  </main>
                </section>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
