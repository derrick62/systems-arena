/**
 * AdminAnalytics.jsx - Problem Analytics Page
 * -------------------------------------------
 * Shows problem stats, success rates, and platform usage data.
 */

import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  BookOpenCheck,
  Gauge,
  Search,
  Users,
} from "lucide-react";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import AdminAccessDenied from "../../components/admin/AdminAccessDenied";
import { useAuth } from "../../context/AuthContext";
import { canViewAnalytics } from "../../utils/adminPermissions";
import AdminAnalyticsHeader from "./components/analytics/AdminAnalyticsHeader";
import AdminAnalyticsTabs from "./components/analytics/AdminAnalyticsTabs";
import AdminTelemetryPanel from "./components/analytics/AdminTelemetryPanel";
import AdminSystemPerformancePanel from "./components/analytics/AdminSystemPerformancePanel";
import DecisionActionPanel from "./components/analytics/DecisionActionPanel";
import DecisionHealthCard from "./components/analytics/DecisionHealthCard";
import { useAdminAnalyticsData } from "./hooks/useAdminAnalyticsData";
import {
  formatDuration,
  formatRewardType,
  formatStatus,
  getCorrectRate,
  getLowSolveTopics,
  getPracticeSplitTotal,
  getProblemSignal,
  getProblemStats,
  getTopConceptIssues,
  getTopProblemIssues,
  getTopSubmissionResult,
  getTotalSubmissions,
  getVisibleAnalyticsProblems,
  statusClass,
} from "./utils/adminAnalyticsUtils";
import "./AdminAnalytics.css";

const AdminAnalytics = () => {
  const { user } = useAuth();
  const canAccess = canViewAnalytics(user);
  const [activeTab, setActiveTab] = useState("decision");
  const [problemSearch, setProblemSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [signalFilter, setSignalFilter] = useState("all");
  const [problemSort, setProblemSort] = useState("attempts");
  const {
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
  } = useAdminAnalyticsData(canAccess);

  const problemStats = useMemo(() => {
    return getProblemStats(problems);
  }, [problems]);

  const visibleProblems = useMemo(() => {
    return getVisibleAnalyticsProblems({
      difficultyFilter,
      problemSearch,
      problemSort,
      problems,
      signalFilter,
    });
  }, [difficultyFilter, problemSearch, problemSort, problems, signalFilter]);

  const topSubmissionResult = useMemo(() => {
    return getTopSubmissionResult(overview);
  }, [overview]);

  const practiceSplitTotal = getPracticeSplitTotal(practiceData);

  const lowSolveTopics = useMemo(() => {
    return getLowSolveTopics(practiceData);
  }, [practiceData]);

  const topConceptIssues = useMemo(() => {
    return getTopConceptIssues(decisionData);
  }, [decisionData]);

  const topProblemIssues = useMemo(() => {
    return getTopProblemIssues(decisionData);
  }, [decisionData]);

  if (!canAccess) {
    return (
      <AdminAccessDenied message="Your role does not include analytics access." />
    );
  }

  if (loading) {
    return (
      <div className="admin-analytics">
        <h1>Analytics</h1>
        {[1, 2, 3].map((i) => (
          <LoadingSkeleton key={i} variant="card" lines={4} />
        ))}
      </div>
    );
  }

  return (
    <div className="admin-analytics">
      <AdminAnalyticsHeader lastUpdated={lastUpdated} onRefresh={fetchData} />

      {error && <ErrorMessage message={error} onDismiss={() => setError("")} />}

      <AdminAnalyticsTabs activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "decision" && decisionData && (
        <div className="decision-analytics">
          <section className="decision-hero">
            <div>
              <span className="admin-kicker">Decision Analytics V1</span>
              <h2>What Needs Attention?</h2>
              <p>
                Health labels, evidence, and recommended actions for learning,
                content, Arena, learners, and platform performance.
              </p>
            </div>
            <span className="admin-meta-text">
              Generated {new Date(decisionData.generatedAt).toLocaleString()}
            </span>
          </section>

          <div className="decision-health-grid">
            <DecisionHealthCard
              Icon={BookOpenCheck}
              title="Learning Health"
              status={decisionData.learningHealth?.status}
              metric={decisionData.learningHealth?.activeLearners7d || 0}
              label="active learners, 7d"
              action={decisionData.learningHealth?.action}
              statusClass={statusClass}
              formatStatus={formatStatus}
            />
            <DecisionHealthCard
              Icon={Gauge}
              title="Arena Operations"
              status={decisionData.arenaOperations?.status}
              metric={decisionData.arenaOperations?.lastSecondSubmissions || 0}
              label="last-10s submits"
              action={decisionData.arenaOperations?.action}
              statusClass={statusClass}
              formatStatus={formatStatus}
            />
            <DecisionHealthCard
              Icon={Activity}
              title="System Performance"
              status={decisionData.systemPerformance?.status}
              metric={`${decisionData.systemPerformance?.executionMs?.p95 || 0}ms`}
              label="p95 execution"
              action={decisionData.systemPerformance?.action}
              statusClass={statusClass}
              formatStatus={formatStatus}
            />
            <DecisionHealthCard
              Icon={Users}
              title="Learner Intervention"
              status={(decisionData.learnerInterventions || []).length > 0 ? "needs_review" : "healthy"}
              metric={(decisionData.learnerInterventions || []).length}
              label="learners flagged"
              action="Prioritize learners with repeated failures, skips, inactivity, or weak Arena transfer."
              statusClass={statusClass}
              formatStatus={formatStatus}
            />
          </div>

          <div className="decision-metrics-band">
            <span>
              <strong>{decisionData.learningHealth?.solveRate || 0}%</strong>
              practice solve rate
            </span>
            <span>
              <strong>{decisionData.learningHealth?.skipRate || 0}%</strong>
              practice skip rate
            </span>
            <span>
              <strong>{decisionData.learningHealth?.avgAttemptsBeforeSolve || 0}</strong>
              avg attempts before solve
            </span>
            <span>
              <strong>{decisionData.systemPerformance?.queueMs?.p95 || 0}ms</strong>
              queue p95
            </span>
            <span>
              <strong>{decisionData.systemPerformance?.runnerRoundTripMs?.p95 || 0}ms</strong>
              runner p95
            </span>
          </div>

          <div className="decision-workspace">
            <div className="decision-action-column">
              <DecisionActionPanel
                title="Concepts To Review"
                countLabel={`${topConceptIssues.length} flagged`}
                emptyText="No concept currently needs review."
                hideWhenEmpty
                items={topConceptIssues}
                renderItem={(concept) => (
                  <article key={concept.conceptId} className="decision-item">
                    <div>
                      <strong>{concept.name}</strong>
                      <small>
                        Solve {concept.solveRate}% · Skip {concept.skipRate}% · Arena transfer {concept.arenaTransferSuccess}%
                      </small>
                    </div>
                    <span className={statusClass(concept.status)}>{formatStatus(concept.status)}</span>
                    <p>{concept.action}</p>
                  </article>
                )}
              />

              <DecisionActionPanel
                title="Problems To Edit"
                countLabel={`${topProblemIssues.length} flagged`}
                emptyText="No problem currently needs review."
                hideWhenEmpty
                items={topProblemIssues}
                renderItem={(problem) => (
                  <article key={problem.problemId} className="decision-item">
                    <div>
                      <strong>{problem.title}</strong>
                      <small>
                        {problem.conceptName || "No concept"} · Hidden fail {problem.hiddenFailureRate}% · Skip {problem.skipRate}%
                      </small>
                    </div>
                    <span className={statusClass(problem.status)}>{formatStatus(problem.status)}</span>
                    <p>{problem.action}</p>
                  </article>
                )}
              />

              <DecisionActionPanel
                title="Learner Intervention Queue"
                countLabel={`${(decisionData.learnerInterventions || []).length} learners`}
                emptyText="No learners are currently flagged."
                hideWhenEmpty
                items={(decisionData.learnerInterventions || []).slice(0, 6)}
                renderItem={(learner) => (
                  <article key={learner.userId} className="decision-item">
                    <div>
                      <strong>{learner.username}</strong>
                      <small>{learner.reasons.join(" · ")}</small>
                    </div>
                    <p>{learner.action}</p>
                  </article>
                )}
              />

              {topConceptIssues.length === 0 &&
                topProblemIssues.length === 0 &&
                (decisionData.learnerInterventions || []).length === 0 && (
                  <section className="decision-panel decision-clear-panel">
                    <h3>No urgent learning actions</h3>
                    <p className="muted-section-text">
                      Concepts, problems, and learner interventions are not currently flagged.
                    </p>
                  </section>
                )}
            </div>

            <aside className="decision-ops-column">
              <AdminSystemPerformancePanel systemPerformance={decisionData.systemPerformance} />
              <AdminTelemetryPanel systemPerformance={decisionData.systemPerformance} />
            </aside>
          </div>
        </div>
      )}

      {activeTab === "engagement" && engagementData && (
        <div className="engagement-analytics">
          <div className="overview-cards">
            <div className="overview-card">
              <span className="overview-value">{engagementData.summary?.activeLearners7d || 0}</span>
              <span className="overview-label">Weekly Active Learners</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{engagementData.summary?.activeLearners30d || 0}</span>
              <span className="overview-label">Monthly Active Learners</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{formatDuration(engagementData.summary?.activeSeconds7d)}</span>
              <span className="overview-label">Active Time, 7d</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{engagementData.summary?.solveToSkipRatio || 0}:1</span>
              <span className="overview-label">Solve/Skip Ratio</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{formatDuration(engagementData.solveEfficiency?.avgTimeToSolveSeconds)}</span>
              <span className="overview-label">Avg Time To Solve</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{engagementData.solveEfficiency?.avgAttemptsBeforeSolve || 0}</span>
              <span className="overview-label">Attempts Before Solve</span>
            </div>
          </div>

          <div className="engagement-grid">
            <section className="overview-section">
              <h3>Retention</h3>
              <div className="retention-grid">
                {[
                  ["Day 1", engagementData.retention?.day1],
                  ["Day 7", engagementData.retention?.day7],
                  ["Day 30", engagementData.retention?.day30],
                ].map(([label, metric]) => (
                  <div key={label} className="retention-card">
                    <strong>{metric?.rate || 0}%</strong>
                    <span>{label}</span>
                    <small>{metric?.retained || 0}/{metric?.eligible || 0} learners</small>
                  </div>
                ))}
              </div>
            </section>

            <section className="overview-section">
              <h3>Recommended Actions</h3>
              <div className="decision-list">
                {(engagementData.recommendedActions || []).map((action) => (
                  <article key={action} className="decision-item single-column">
                    <div>
                      <strong>{action}</strong>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <div className="engagement-grid">
            <section className="overview-section">
              <h3>Practice Time By Concept</h3>
              <div className="top-users-list">
                {(engagementData.practiceTimeByConcept || []).slice(0, 8).map((concept, index) => (
                  <div key={concept.conceptId} className="top-user-row">
                    <span className="top-user-rank">#{index + 1}</span>
                    <span className="top-user-name">
                      {concept.name}
                      <small>{concept.learners} learners · {concept.solvedRecords} solved records</small>
                    </span>
                    <span className="top-user-matches">{formatDuration(concept.timeSpentSeconds)}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="overview-section">
              <h3>Learner Intervention Queue</h3>
              <div className="top-users-list">
                {supportQueue.length === 0 ? (
                  <p className="muted-section-text">No learners currently need intervention.</p>
                ) : (
                  supportQueue.map((learner) => (
                    <Link key={learner.userId} className="top-user-row support-queue-row" to={`/admin/users/${learner.userId}`}>
                      <span className={`support-status-dot ${learner.supportStatus || "open"}`} />
                      <span className="top-user-name">
                        {learner.username}
                        <small>
                          {(learner.riskLabels || []).map((risk) => risk.label).join(" · ") || "Needs review"}
                        </small>
                      </span>
                      <span className="top-user-matches">{learner.riskScore}</span>
                    </Link>
                  ))
                )}
              </div>
            </section>
          </div>

          <div className="engagement-grid">
            <section className="overview-section">
              <h3>Practice To Arena Transfer</h3>
              <div className="analytics-table-wrapper compact-table-wrapper">
                <table className="analytics-table engagement-table">
                  <thead>
                    <tr>
                      <th>Concept</th>
                      <th>Ready</th>
                      <th>Transfer</th>
                      <th>Arena Success</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(engagementData.transferByConcept || []).slice(0, 8).map((concept) => (
                      <tr key={concept.conceptId}>
                        <td className="prob-title">
                          <span>{concept.name}</span>
                          <small>{concept.practiceLearners} practice learners</small>
                        </td>
                        <td>{concept.readinessRate}%</td>
                        <td>{concept.transferRate}%</td>
                        <td>{concept.arenaSuccessRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="overview-section">
              <h3>Top Active Learners</h3>
              <div className="top-users-list">
                {(engagementData.topActiveLearners || []).slice(0, 8).map((learner, index) => (
                  <div key={learner.userId} className="top-user-row">
                    <span className="top-user-rank">#{index + 1}</span>
                    <span className="top-user-name">
                      {learner.username}
                      <small>{learner.events7d} events this week</small>
                    </span>
                    <span className="top-user-matches">{formatDuration(learner.activeSeconds7d)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="overview-section">
            <h3>Daily Active Trend</h3>
            <div className="daily-active-grid">
              {(engagementData.dailyActive || []).map((day) => (
                <div key={String(day.date)} className="daily-active-cell">
                  <span>{new Date(day.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                  <strong>{day.activeLearners}</strong>
                  <small>{formatDuration(day.activeSeconds)}</small>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Problems Tab */}
      {activeTab === "problems" && (
        <div className="problems-analytics">
          <div className="overview-cards problem-summary-cards">
            <div className="overview-card">
              <span className="overview-value">{problemStats.attempts}</span>
              <span className="overview-label">Total Attempts</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{problemStats.avgSuccess}%</span>
              <span className="overview-label">Average Success</span>
            </div>
            <div className="overview-card">
              <span className="overview-value text-value">{problemStats.mostAttempted}</span>
              <span className="overview-label">Most Attempted</span>
            </div>
            <div className="overview-card">
              <span className="overview-value text-value">{problemStats.lowestSuccess}</span>
              <span className="overview-label">Lowest Success</span>
            </div>
          </div>

          <div className="analytics-controls">
            <label className="admin-search-wrap">
              <Search size={15} />
              <input
                className="admin-search-input"
                type="search"
                value={problemSearch}
                placeholder="Search problem, concept, or tag"
                onChange={(event) => setProblemSearch(event.target.value)}
              />
            </label>
            <select
              className="admin-select"
              value={difficultyFilter}
              onChange={(event) => setDifficultyFilter(event.target.value)}
            >
              <option value="all">All difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <select
              className="admin-select"
              value={signalFilter}
              onChange={(event) => setSignalFilter(event.target.value)}
            >
              <option value="all">All signals</option>
              <option value="low-sample">Low sample</option>
              <option value="needs-review">Needs review</option>
              <option value="high-pass">High pass rate</option>
              <option value="balanced">Balanced</option>
            </select>
            <select
              className="admin-select"
              value={problemSort}
              onChange={(event) => setProblemSort(event.target.value)}
            >
              <option value="attempts">Most attempts</option>
              <option value="success-low">Lowest success</option>
              <option value="success-high">Highest success</option>
              <option value="users">Most users</option>
            </select>
          </div>

          <div className="signal-legend">
            <span><strong>Low sample</strong> fewer than 5 attempts</span>
            <span><strong>Needs review</strong> below 35% success</span>
            <span><strong>High pass rate</strong> above 85% success</span>
            <span><strong>Balanced</strong> normal signal</span>
          </div>

          {visibleProblems.length === 0 ? (
            <p className="empty-text">No submission data yet.</p>
          ) : (
            <div className="analytics-table-wrapper">
              <table className="analytics-table">
                <thead>
                  <tr>
                    <th>Problem</th>
                    <th>Concept</th>
                    <th>Difficulty</th>
                    <th>Signal</th>
                    <th>Attempts</th>
                    <th>Success Rate</th>
                    <th>Unique Users</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleProblems.map((p) => {
                    const signal = getProblemSignal(p);

                    return (
                    <tr key={p.problem_id}>
                      <td className="prob-title">
                        <span>{p.title}</span>
                        {p.tag_names && <small>{p.tag_names}</small>}
                      </td>
                      <td>{p.concept_name || "-"}</td>
                      <td>
                        <span
                          className={`difficulty-tag difficulty-${p.difficulty?.toLowerCase()}`}
                        >
                          {p.difficulty}
                        </span>
                      </td>
                      <td>
                        <span className={`problem-signal signal-${signal.key}`}>
                          {signal.label}
                        </span>
                      </td>
                      <td>{p.total_attempts}</td>
                      <td>
                        <div className="success-bar-container">
                          <div
                            className={`success-bar-fill ${p.success_rate >= 50 ? "bar-good" : "bar-poor"}`}
                            style={{
                              width: `${Math.min(p.success_rate || 0, 100)}%`,
                            }}
                          />
                          <span className="success-text">
                            {p.success_rate || 0}%
                          </span>
                        </div>
                      </td>
                      <td>{p.unique_users}</td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Overview Tab */}
      {activeTab === "overview" && overview && (
        <div className="overview-analytics">
          {/* Summary Cards */}
          <div className="overview-cards">
            <div className="overview-card">
              <span className="overview-value">{overview.totalCompleted}</span>
              <span className="overview-label">Completed Matches</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">
                {overview.avgMatchDuration
                  ? `${Math.floor(overview.avgMatchDuration / 60)}m ${overview.avgMatchDuration % 60}s`
                  : "—"}
              </span>
              <span className="overview-label">Avg Match Duration</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{getTotalSubmissions(overview)}</span>
              <span className="overview-label">Total Submissions</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{getCorrectRate(overview)}%</span>
              <span className="overview-label">Correct Rate</span>
            </div>
          </div>

          <div className="insight-strip">
            <span>
              Most common result:{" "}
              <strong>{topSubmissionResult?.result || "No submission data"}</strong>
            </span>
            <span>
              Top players tracked: <strong>{overview.topUsers?.length || 0}</strong>
            </span>
          </div>

          {/* Submission Breakdown */}
          <div className="overview-section">
            <h3>Submission Results</h3>
            <div className="breakdown-bars">
              {(overview.submissionBreakdown || []).map((item) => (
                <div key={item.result} className="breakdown-row">
                  <span className="breakdown-label">{item.result}</span>
                  <div className="breakdown-bar-container">
                    <div
                      className={`breakdown-bar bar-${item.result}`}
                      style={{
                        width: `${Math.max((item.count / Math.max(...overview.submissionBreakdown.map((i) => i.count))) * 100, 2)}%`,
                      }}
                    />
                  </div>
                  <span className="breakdown-count">{item.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top Users */}
          <div className="overview-section">
            <h3>Top Players</h3>
            <div className="top-users-list">
              {(overview.topUsers || []).map((user, i) => (
                <div key={user.username} className="top-user-row">
                  <span className="top-user-rank">#{i + 1}</span>
                  <span className="top-user-name">{user.username}</span>
                  <span className="top-user-matches">
                    {user.matches_played} matches
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Practice Tab */}
      {activeTab === "practice" && practiceData && (
        <div className="overview-analytics">
          <div className="overview-cards">
            <div className="overview-card">
              <span className="overview-value">{practiceData.activeUsers}</span>
              <span className="overview-label">Active Practice Users</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">
                {practiceData.problemsSolved}
              </span>
              <span className="overview-label">Problems Solved</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">
                {practiceData.conceptsCompleted}
              </span>
              <span className="overview-label">Concepts Completed</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{practiceSplitTotal}</span>
              <span className="overview-label">Practice/Competitive Uses</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">
                {formatDuration(practiceData.avgTimeSpentSeconds)}
              </span>
              <span className="overview-label">Avg Practice Time</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{practiceData.totalSkips || 0}</span>
              <span className="overview-label">Skip Events</span>
            </div>
          </div>

          {/* Problem Breakdown */}
          <div className="overview-section">
            <h3>Problem Distribution</h3>
            <div className="breakdown-bars">
              {(practiceData.problemBreakdown || []).map((item, index) => (
                <div key={`${item.problem_type}-${index}`} className="breakdown-row">
                  <span className="breakdown-label">
                    {item.problem_type === "practice"
                      ? "Practice"
                      : "Competitive"}
                  </span>
                  <div className="breakdown-bar-container">
                    <div
                      className={`breakdown-bar ${item.problem_type === "practice" ? "bar-correct" : "bar-wrong"}`}
                      style={{
                        width: `${(item.count / Math.max(...practiceData.problemBreakdown.map((i) => i.count))) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="breakdown-count">{item.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Most Practiced Topics */}
          <div className="overview-section">
            <h3>Most Practiced Topics</h3>
            <div className="top-users-list">
              {(practiceData.topTopics || []).map((topic, i) => (
                <div key={`practice-topics-${i}`} className="top-user-row">
                  <span className="top-user-rank">#{i + 1}</span>
                  <span className="top-user-name">{topic.concept_name}</span>
                  <span className="top-user-matches">
                    {topic.solved}/{topic.attempts} solved
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="overview-section">
            <h3>Topics Needing Support</h3>
            <div className="top-users-list">
              {lowSolveTopics.length === 0 ? (
                <p className="muted-section-text">No low-solve topics with enough data yet.</p>
              ) : (
                lowSolveTopics.map((topic, index) => {
                  const rate = Math.round(
                    (Number(topic.solved || 0) / Math.max(Number(topic.attempts || 0), 1)) * 100,
                  );

                  return (
                    <div key={`low-solve-topic-${index}`} className="top-user-row">
                      <span className="top-user-rank">{rate}%</span>
                      <span className="top-user-name">{topic.concept_name}</span>
                      <span className="top-user-matches">
                        {topic.solved}/{topic.attempts} solved
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="overview-section">
            <h3>Practice Struggle Signals</h3>
            <div className="top-users-list">
              {(practiceData.struggleSignals || []).length === 0 ? (
                <p className="muted-section-text">No struggle signals with enough data yet.</p>
              ) : (
                practiceData.struggleSignals.map((item) => (
                  <div key={item.problem_id} className="top-user-row">
                    <span className="top-user-rank">
                      {formatDuration(item.avg_time_spent_seconds)}
                    </span>
                    <span className="top-user-name">
                      {item.title}
                      <small>{item.concept_name}</small>
                    </span>
                    <span className="top-user-matches">
                      {item.skipped_users || 0} skipped, {item.solved_users || 0}/{item.engaged_users || 0} solved
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* Rewards Tab */}
      {activeTab === "rewards" && rewardData && (
        <div className="overview-analytics reward-analytics">
          <div className="overview-cards">
            <div className="overview-card">
              <span className="overview-value">{rewardData.totals?.xpAwarded || 0}</span>
              <span className="overview-label">XP Awarded</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{rewardData.totals?.pointsAwarded || 0}</span>
              <span className="overview-label">Points Awarded</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{rewardData.totals?.eventCount || 0}</span>
              <span className="overview-label">Reward Events</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{rewardData.totals?.rewardedUsers || 0}</span>
              <span className="overview-label">Rewarded Users</span>
            </div>
            <div className="overview-card">
              <span className="overview-value">{rewardData.totals?.achievementUnlocks || 0}</span>
              <span className="overview-label">Achievement Unlocks</span>
            </div>
          </div>

          <div className="reward-grid">
            <section className="overview-section">
              <h3>Reward Breakdown</h3>
              <div className="reward-list">
                {(rewardData.breakdown || []).length === 0 ? (
                  <p className="muted-section-text">No reward events recorded yet.</p>
                ) : (
                  rewardData.breakdown.map((item, index) => (
                    <div key={`reward-breakdown-${item.eventType}-${index}`} className="reward-row">
                      <span>
                        <strong>{formatRewardType(item.eventType)}</strong>
                        <small>{item.eventCount} events</small>
                      </span>
                      <b>{item.xpAwarded} XP</b>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="overview-section">
              <h3>Top XP Earners</h3>
              <div className="reward-list">
                {(rewardData.topEarners || []).length === 0 ? (
                  <p className="muted-section-text">No rewarded users yet.</p>
                ) : (
                  rewardData.topEarners.map((item, index) => (
                    <div key={item.userId} className="reward-row">
                      <span>
                        <strong>#{index + 1} {item.username}</strong>
                        <small>{item.eventCount} reward events</small>
                      </span>
                      <b>{item.xpAwarded} XP</b>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <div className="reward-grid">
            <section className="overview-section">
              <h3>Achievement Unlocks</h3>
              <div className="reward-list">
                {(rewardData.achievements || []).length === 0 ? (
                  <p className="muted-section-text">No achievements unlocked yet.</p>
                ) : (
                  rewardData.achievements.map((item, index) => (
                    <div key={`${item.achievementId}-${index}`} className="reward-row">
                      <span>
                        <strong>{item.title}</strong>
                        <small>{item.achievementId}</small>
                      </span>
                      <b>{item.unlockCount}</b>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="overview-section">
              <h3>Recent Reward Events</h3>
              <div className="reward-list">
                {(rewardData.recentEvents || []).length === 0 ? (
                  <p className="muted-section-text">No recent reward events.</p>
                ) : (
                  rewardData.recentEvents.map((event) => (
                    <div key={event.eventId} className="reward-row reward-event-row">
                      <span>
                        <strong>{event.metadata?.title || formatRewardType(event.eventType)}</strong>
                        <small>
                          {event.username} - {event.sourceType || "system"} {event.sourceId || ""}
                        </small>
                      </span>
                      <b>+{event.xpAmount} XP</b>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAnalytics;
