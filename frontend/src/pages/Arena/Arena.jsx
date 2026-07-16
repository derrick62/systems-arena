/**
 * Arena.jsx - Coding Arena Page
 * ------------------------------
 * Professional competitive coding interface.
 * Features Monaco editor, single-attempt rounds, opponent status, sound effects,
 * round transitions with celebration screens, and state synchronization.
 *
 * Reliability protections added here:
 * - Refresh recovery: the arena stores/reuses active session context.
 * - Active match recovery: if no route state exists, it asks the backend for
 *   the user's active match before redirecting away.
 * - Server-time timer support: timer calculations use serverNow offset when
 *   provided by the backend.
 * - Stable idempotency: every user/round official submit gets one stable key.
 * - Stale event protection: socket results are ignored if they do not belong
 *   to the current session/round.
 * - Queued submission fallback: if socket result is missed, the UI polls the
 *   backend for the submission result.
 * - Run result protection: late Run responses are ignored after round changes.
 * - Confirmed forfeit: official forfeit uses HTTP confirmation before leaving.
 * - Active-match navigation guard: browser refresh/close warns, browser back
 *   opens a clean "Stay or Forfeit" confirmation modal.
 * - Timeout cleanup: all delayed transition timers are tracked and cleared.
 *
 * Winner-resolution fix:
 * - Match result navigation now normalizes winner fields before deciding
 *   Won/Lost/Draw.
 * - handleRoundEnded stores a resolved winner_id before setting the session
 *   status to completed.
 * - The completed-session guard no longer interrupts the normal round-ended
 *   overlay flow.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import useSound from "../../hooks/useSound";
import useArenaRoundTimer from "./hooks/useArenaRoundTimer";
import useArenaMatchRecovery from "./hooks/useArenaMatchRecovery";
import useArenaNavigationGuard from "./hooks/useArenaNavigationGuard";
import useArenaSubmission from "./hooks/useArenaSubmission";
import useArenaSocket from "./hooks/useArenaSocket";
import { getStarterCode, isStarterCode } from "./utils/languageTemplates";
import {
  buildFinalMatchCopy,
  buildMatchReflection,
  buildRoundReflection,
  getRoundCopy,
  idsEqual,
  pickFirstValue,
  resolveMatchWinnerId,
} from "./utils/matchReflection";
import {
  SUBMISSION_PROGRESS_COPY,
  getJudgeLabel,
} from "./utils/submissionStatus";
import {
  clearStoredArenaContext,
  readStoredArenaContext,
} from "./utils/arenaStorage";
import { getErrorMessage } from "../../utils/errorHandling";
import ArenaHeader from "./components/ArenaHeader";
import ArenaModals from "./components/ArenaModals";
import {
  ArenaGetReadyScreen,
  ArenaLoadingScreen,
} from "./components/ArenaStatusScreen";
import ArenaWorkbench from "./components/ArenaWorkbench";
import ProblemPanel from "./components/ProblemPanel";
import RoundResultOverlay from "./components/RoundResultOverlay";
import "./Arena.css";

const PHASE = {
  READING: "reading",
  CODING: "coding",
  ENDED: "ended",
};

const Arena = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { socket, connected, connectionStatus } = useSocket();
  const { sounds, toggleMute, muted } = useSound();

  // --------------------------------------------------
  // Arena context recovery.
  //
  // The lobby normally navigates here with location.state. However, browser
  // refresh loses location.state. To avoid kicking a player out of a live
  // match, we first try route state, then sessionStorage, then backend recovery.
  // --------------------------------------------------
  const [arenaContext, setArenaContext] = useState(() => {
    const routeContext = location.state || {};
    if (routeContext.sessionId) return routeContext;
    return readStoredArenaContext() || {};
  });

  const sessionId = arenaContext?.sessionId;
  const opponent = arenaContext?.opponent;
  const solo = Boolean(arenaContext?.solo);

  // Core state
  const [problem, setProblem] = useState(null);
  const [code, setCode] = useState("");
  const [roundData, setRoundData] = useState(null);
  const [sessionData, setSessionData] = useState(null);
  const [phase, setPhase] = useState(PHASE.READING);
  const [totalTime, setTotalTime] = useState(60);
  const [readingTime, setReadingTime] = useState(10);

  // Single submission tracking for one-attempt competitive rounds.
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [opponentStatus, setOpponentStatus] = useState("coding");
  const [submitting, setSubmitting] = useState(false);
  const [submissionPending, setSubmissionPending] = useState(false);

  // Feedback and UI state
  const [reconnectNotice, setReconnectNotice] = useState("");
  const [result, setResult] = useState(null);
  const [runResult, setRunResult] = useState(null);
  const [runningCode, setRunningCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForfeitModal, setShowForfeitModal] = useState(false);
  const [showLeaveArenaModal, setShowLeaveArenaModal] = useState(false);
  const [languageChangeRequest, setLanguageChangeRequest] = useState(null);
  const [showStarterSubmitModal, setShowStarterSubmitModal] = useState(false);

  // Round transition states
  const [showRoundResult, setShowRoundResult] = useState(false);
  const [roundResultData, setRoundResultData] = useState(null);
  const [showGetReady, setShowGetReady] = useState(false);
  const [nextRoundNumber, setNextRoundNumber] = useState(null);
  const [shouldRenderEditor, setShouldRenderEditor] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [forfeiting, setForfeiting] = useState(false);

  // Backend-driven match configuration.
  // Defaults preserve the old behavior if backend metadata is not present.
  const [maxLives, setMaxLives] = useState(3);
  const [totalRounds, setTotalRounds] = useState(5);

  // Guards against duplicate socket events and stale polling during round
  // transitions. Without this, the result overlay can be overwritten by a late
  // match-state fetch.
  const [stateUpdateLocked, setStateUpdateLocked] = useState(false);
  const processedRoundIds = useRef(new Set());
  const processedForfeitRef = useRef(false);

  // All delayed state transitions are tracked here so unmounting the arena does
  // not leave old setTimeout callbacks trying to update dead state.
  const timeoutsRef = useRef(new Set());

  // Polling refs for recovery paths.
  const pendingSubmissionPollRef = useRef(null);
  const roundRecoveryPollRef = useRef(null);

  // Stable official submit keys: one idempotency key per user/session/round.
  // This protects retries from being interpreted as new official attempts.
  const idempotencyKeysRef = useRef(new Map());

  // Refs mirror critical state so socket handlers and polling callbacks always
  // compare against the latest active session/round even if closures are old.
  const roundDataRef = useRef(null);
  const sessionDataRef = useRef(null);
  const phaseRef = useRef(PHASE.READING);
  const codeRef = useRef("");
  const languageRef = useRef("cpp");
  const hasSubmittedRef = useRef(false);
  const matchRoundsRef = useRef([]);
  const roundTimeoutRecoveryHandlerRef = useRef(null);

  // Language state
  const [language, setLanguage] = useState("cpp");

  const editorRef = useRef(null);
  const submitLockRef = useRef(false);
  const submitHandlerRef = useRef(null);
  const starterSubmitResolverRef = useRef(null);

  useEffect(() => {
    roundDataRef.current = roundData;
  }, [roundData]);

  useEffect(() => {
    sessionDataRef.current = sessionData;
  }, [sessionData]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    codeRef.current = code;
  }, [code]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    hasSubmittedRef.current = hasSubmitted;
  }, [hasSubmitted]);

  useEffect(() => {
    matchRoundsRef.current = [];
  }, [sessionId]);

  const scheduleArenaTimeout = useCallback((callback, delay) => {
    const id = setTimeout(() => {
      timeoutsRef.current.delete(id);
      callback();
    }, delay);

    timeoutsRef.current.add(id);
    return id;
  }, []);

  const clearPendingSubmissionPoll = useCallback(() => {
    if (pendingSubmissionPollRef.current) {
      clearInterval(pendingSubmissionPollRef.current);
      pendingSubmissionPollRef.current = null;
    }
  }, []);

  const clearRoundRecoveryPoll = useCallback(() => {
    if (roundRecoveryPollRef.current) {
      clearInterval(roundRecoveryPollRef.current);
      roundRecoveryPollRef.current = null;
    }
  }, []);

  const confirmStarterSubmit = useCallback(
    () =>
      new Promise((resolve) => {
        starterSubmitResolverRef.current = resolve;
        setShowStarterSubmitModal(true);
      }),
    [],
  );

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach((id) => clearTimeout(id));
      timeoutsRef.current.clear();
      clearPendingSubmissionPoll();
      clearRoundRecoveryPoll();
    };
  }, [clearPendingSubmissionPoll, clearRoundRecoveryPoll]);

  const {
    applyServerNow,
    calculateTimeRemaining,
    resetTimerTick,
  } = useArenaRoundTimer({
    phase,
    phaseConstants: PHASE,
    setPhase,
    totalTime,
    setTotalTime,
    setReadingTime,
    roundData,
    showRoundResult,
    showGetReady,
    sounds,
    scheduleArenaTimeout,
    onRoundExpiredRef: roundTimeoutRecoveryHandlerRef,
  });

  useArenaNavigationGuard({
    sessionId,
    sessionDataRef,
    navigating,
    forfeiting,
    showRoundResult,
    showGetReady,
    setShowLeaveArenaModal,
  });

  const { fetchMatchState } = useArenaMatchRecovery({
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
  });

  const getActiveRoundId = useCallback(() => {
    const current = roundDataRef.current;
    return current?.roundId || current?.round_id || null;
  }, []);

  const eventMatchesCurrentSession = useCallback(
    (data) => !data?.sessionId || Number(data.sessionId) === Number(sessionId),
    [sessionId],
  );

  const eventMatchesCurrentRound = useCallback(
    (data) =>
      !data?.roundId || Number(data.roundId) === Number(getActiveRoundId()),
    [getActiveRoundId],
  );

  const navigateToMatchResult = useCallback(
    ({ result: matchResult, message, rewards = [], reflection = null }) => {
      setShouldRenderEditor(false);
      setNavigating(true);
      clearStoredArenaContext();
      const resultPath = sessionId ? `/match-result/${sessionId}` : "/match-result";

      scheduleArenaTimeout(() => {
        navigate(resultPath, {
          state: { result: matchResult, message, rewards, reflection, sessionId },
          replace: true,
        });
      }, 250);
    },
    [navigate, scheduleArenaTimeout, sessionId],
  );

  const handleForfeitEvent = useCallback(
    (data) => {
      if (!eventMatchesCurrentSession(data)) return;
      if (processedForfeitRef.current) return;

      processedForfeitRef.current = true;

      const iForfeited = idsEqual(
        pickFirstValue(data.loserId, data.forfeitedBy),
        user.user_id,
      );

      const iWon = idsEqual(
        pickFirstValue(data.winnerId, data.matchWinner, data.winner_id),
        user.user_id,
      );
      const matchResult = iForfeited ? "Lost" : iWon ? "Won" : "Draw";
      const matchMessage = iForfeited
        ? "You forfeited the match."
        : iWon
          ? "Opponent forfeited the match!"
          : "The match ended.";

      navigateToMatchResult({
        result: matchResult,
        message: matchMessage,
        rewards: data.rewards || [],
        reflection: buildMatchReflection({
          result: matchResult,
          message: matchMessage,
          rewards: data.rewards || [],
          rounds: matchRoundsRef.current,
          problem,
          session: sessionDataRef.current,
          isSolo: solo,
        }),
      });
    },
    [eventMatchesCurrentSession, navigateToMatchResult, problem, solo, user.user_id],
  );

  /**
   * Handle round ended event from server.
   *
   * Important:
   * When matchOver is true, resolve and store winner_id before marking the
   * session as completed. Otherwise the completed-session guard can see
   * "completed" with no winner_id and incorrectly navigate as Draw.
   */
  const handleRoundEnded = (data) => {
    const session = sessionDataRef.current || {};
    const activeProblem = problem || {};
    const activeRound = roundDataRef.current || {};
    const isSoloRound = Boolean(data.isSolo ?? solo);
    const iAmPlayer1 = idsEqual(user.user_id, session.player1_id);
    const roundCopy = getRoundCopy(data, user.user_id);

    const resolvedMatchWinnerId = data.matchOver
      ? resolveMatchWinnerId(data, session, isSoloRound)
      : null;

    let title;
    let icon;
    let isPositive;

    if (
      data.outcome === "timeout" ||
      data.outcome === "timeout_solo" ||
      data.outcome === "both_failed" ||
      data.outcome === "failed_solo"
    ) {
      title = "Time's Up";
      icon = "⏰";
      isPositive = false;

      if (data.outcome === "both_failed") {
        title = "Both Failed";
        icon = "✕";
      } else if (data.outcome === "failed_solo") {
        title = "Round Failed";
        icon = "✕";
      }
    } else if (idsEqual(data.winnerId, user.user_id)) {
      title = "You Won";
      icon = "🏆";
      isPositive = true;
    } else {
      title = "You Lost";
      icon = "✕";
      isPositive = false;
    }

    const previousMyLives =
      session.myLives ??
      (iAmPlayer1 ? session.player1_lives : session.player2_lives);

    const previousOpponentLives =
      session.opponentLives ??
      (iAmPlayer1 ? session.player2_lives : session.player1_lives);

    const myLives = iAmPlayer1 ? data.player1Lives : data.player2Lives;
    const opponentLives = iAmPlayer1 ? data.player2Lives : data.player1Lives;

    const roundReflection = buildRoundReflection({
      data,
      problem: activeProblem,
      roundData: activeRound,
      userId: user.user_id,
    });

    matchRoundsRef.current = [
      ...matchRoundsRef.current.filter(
        (round) => Number(round.roundNumber) !== Number(roundReflection.roundNumber),
      ),
      roundReflection,
    ].sort((a, b) => Number(a.roundNumber || 0) - Number(b.roundNumber || 0));

    setRoundResultData({
      title,
      icon,
      isPositive,
      ...roundCopy,
      roundNumber: data.roundNumber,
      outcome: data.outcome || (data.winnerId ? "correct" : "timeout"),
      previousMyLives,
      previousOpponentLives,
      myLives,
      opponentLives,
      matchOver: data.matchOver,
      matchWinner: resolvedMatchWinnerId,
    });

    setSessionData((prev) => ({
      ...prev,
      player1_lives: data.player1Lives,
      player2_lives: data.player2Lives,
      myLives,
      opponentLives,

      /**
       * Critical winner-resolution fix.
       * Store the resolved winner before marking completed.
       */
      winner_id: data.matchOver ? resolvedMatchWinnerId : prev?.winner_id,
      status: data.matchOver ? "completed" : prev?.status,
    }));

    setShowRoundResult(true);
    setSubmissionPending(false);
    setSubmitting(false);
    setHasSubmitted(true);

    if (roundCopy.isPositive && data.outcome !== "timeout") {
      sounds.roundEnd();
    }

    scheduleArenaTimeout(() => {
      setShowRoundResult(false);
      setStateUpdateLocked(false);

      if (data.matchOver) {
        const finalCopy = buildFinalMatchCopy({
          winnerId: resolvedMatchWinnerId,
          userId: user.user_id,
          isSolo: isSoloRound,
        });

        clearStoredArenaContext();

        const reflection = buildMatchReflection({
          ...finalCopy,
          rewards: data.rewards || [],
          rounds: matchRoundsRef.current,
          problem: activeProblem,
          session,
          isSolo: isSoloRound,
        });

        navigateToMatchResult({
          result: finalCopy.result,
          message: finalCopy.message,
          rewards: data.rewards || [],
          reflection,
        });
      } else {
        setNextRoundNumber(data.roundNumber + 1);
        setShowGetReady(true);

        scheduleArenaTimeout(() => {
          setShowGetReady(false);
          resetForNewRound();
          fetchMatchState({ resetCode: true });
        }, 2000);
      }
    }, 2500);
  };

  /**
   * Reset state for a new round.
   */
  const resetForNewRound = () => {
    setCode(getStarterCode(language));
    setResult(null);
    setRunResult(null);
    setError("");
    setHasSubmitted(false);
    setSubmissionPending(false);
    setSubmitting(false);
    setOpponentStatus("coding");
    setPhase(PHASE.READING);
    setTotalTime(60);
    setReadingTime(10);
    resetTimerTick();
    clearPendingSubmissionPoll();
    clearRoundRecoveryPoll();
  };

  // Load default language template on initial mount.
  useEffect(() => {
    setCode(getStarterCode("cpp"));
  }, []);

  /**
   * Completed-session guard.
   *
   * This is mainly for loading an already-completed session from refresh/direct
   * navigation. It should not hijack the normal round-ended overlay flow.
   */
  useEffect(() => {
    if (
      sessionData &&
      sessionData.status === "completed" &&
      !loading &&
      !showRoundResult &&
      !stateUpdateLocked &&
      !navigating
    ) {
      const winnerId = pickFirstValue(sessionData.winner_id, sessionData.winnerId);

      const finalCopy = buildFinalMatchCopy({
        winnerId,
        userId: user.user_id,
        isSolo: solo,
      });

      clearStoredArenaContext();

      navigateToMatchResult({
        result: finalCopy.result,
        message: finalCopy.message,
        rewards: sessionData.rewards || [],
        reflection: buildMatchReflection({
          ...finalCopy,
          rewards: sessionData.rewards || [],
          rounds: matchRoundsRef.current,
          problem,
          session: sessionData,
          isSolo: solo,
        }),
      });
    }
  }, [
    sessionData,
    loading,
    showRoundResult,
    stateUpdateLocked,
    navigating,
    navigateToMatchResult,
    problem,
    user.user_id,
    solo,
  ]);

  /**
   * If local time reaches zero but the socket round-ended event is missed,
   * poll match state briefly. Socket remains the fast path; polling is only the
   * recovery net.
   */
  const startRoundTimeoutRecovery = useCallback(() => {
    if (roundRecoveryPollRef.current || showRoundResult || showGetReady) return;

    let attempts = 0;
    roundRecoveryPollRef.current = setInterval(async () => {
      attempts += 1;

      try {
        await fetchMatchState({ force: true, clearRun: false });

        if (attempts >= 6 || processedRoundIds.current.has(getActiveRoundId())) {
          clearRoundRecoveryPoll();
        }
      } catch (error) {
        if (error.response?.status === 429 || error.isRateLimitedCooldown) {
          clearRoundRecoveryPoll();
          return;
        }
        if (attempts >= 6) clearRoundRecoveryPoll();
      }
    }, 1500);
  }, [
    fetchMatchState,
    getActiveRoundId,
    clearRoundRecoveryPoll,
    showRoundResult,
    showGetReady,
  ]);

  useEffect(() => {
    roundTimeoutRecoveryHandlerRef.current = startRoundTimeoutRecovery;
  }, [startRoundTimeoutRecovery]);

  const applySubmissionResult = (res) => {
    if (!eventMatchesCurrentSession(res) || !eventMatchesCurrentRound(res)) {
      return;
    }

    const judgeLabel = getJudgeLabel(res.judge, res.status);
    const roundEffect =
      res.roundResult?.outcome === "both_failed"
        ? "Both players lose 1 life."
        : res.roundResult?.outcome === "failed_solo"
          ? "You lose 1 life."
          : res.roundResult?.outcome === "correct"
            ? "Round ends immediately."
            : "";

    if (res.status === "correct" && res.won) {
      if (res.player1Lives !== undefined && res.player2Lives !== undefined) {
        const session = sessionDataRef.current || {};
        const iAmPlayer1 = idsEqual(user.user_id, session.player1_id);

        setSessionData((prev) => ({
          ...prev,
          player1_lives: res.player1Lives,
          player2_lives: res.player2Lives,
          myLives: iAmPlayer1 ? res.player1Lives : res.player2Lives,
          opponentLives: iAmPlayer1 ? res.player2Lives : res.player1Lives,
        }));
      }

      setResult({
        type: "correct",
        label: judgeLabel,
        message: res.score
          ? `Correct. ${res.score.totalPoints} pts (${res.score.speedBonus} speed bonus). Waiting for round result...`
          : "Correct! Waiting for round result...",
        roundEffect,
        judge: res.judge,
        score: res.score,
      });
      sounds.correct();
    } else if (res.status === "correct" && !res.won) {
      setResult({
        type: "late",
        label: judgeLabel,
        message: "Correct, but someone beat you to it.",
        roundEffect: "Opponent solved first.",
        judge: res.judge,
      });
      sounds.wrong();
    } else if (res.status === "wrong") {
      setResult({
        type: "wrong",
        label: judgeLabel,
        message: res.message || "Incorrect answer. Waiting for opponent...",
        roundEffect,
        judge: res.judge,
      });
      sounds.wrong();
    } else if (res.status === "unsupported_language") {
      setResult({
        type: "blocked",
        label: judgeLabel,
        message: res.message,
        judge: res.judge,
      });
      setHasSubmitted(false);
      sounds.wrong();
    } else if (res.status === "error") {
      setResult({
        type: "error",
        label: judgeLabel,
        message: res.message || "Runtime error. Waiting for opponent...",
        roundEffect,
        judge: res.judge,
      });
      sounds.wrong();
    } else if (res.status === "blocked") {
      setResult({
        type: "blocked",
        label: judgeLabel,
        message: res.message,
        judge: res.judge,
      });
      setHasSubmitted(false);
    }
  };

  const { handleRunCode, handleSubmit } = useArenaSubmission({
    api,
    socket,
    sessionId,
    userId: user.user_id,
    phaseConstants: PHASE,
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
  });

  useArenaSocket({
    socket,
    sessionId,
    connected,
    connectionStatus,
    sessionStatus: sessionData?.status,
    userId: user.user_id,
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
    submissionProgressCopy: SUBMISSION_PROGRESS_COPY,
  });

  const renderJudgeDetails = useCallback((judge) => {
    if (!judge) return null;

    const failed = judge.firstFailedVisible;
    const preview = failed || judge.visibleResults?.[0];

    return (
      <div className="judge-details">
        <div className="judge-summary">
          <span>
            {judge.testsPassed}/{judge.testsTotal} tests
          </span>
          <span>
            {judge.visibleTestsPassed}/{judge.visibleTestsTotal} visible
          </span>
          {judge.secretTestsTotal > 0 && (
            <span>
              {judge.secretTestsPassed}/{judge.secretTestsTotal} hidden
            </span>
          )}
        </div>

        {preview && (
          <div className="judge-case">
            <div>
              <strong>
                {failed ? "First failing visible case" : "Sample visible case"}
              </strong>
            </div>
            <label>Input</label>
            <pre>{preview.input || "(empty)"}</pre>
            <label>Expected</label>
            <pre>{preview.expectedOutput || "(empty)"}</pre>
            <label>Your output</label>
            <pre>{preview.output || preview.error || "(empty)"}</pre>
          </div>
        )}
      </div>
    );
  }, []);

  const renderSubmissionResultPanel = useCallback((submissionResult) => {
    const judge = submissionResult.judge;
    const statusLabel =
      submissionResult.label || getJudgeLabel(judge, submissionResult.type);
    const hasRoundEffect = Boolean(submissionResult.roundEffect);

    return (
      <div className={`result-panel result-panel-${submissionResult.type}`}>
        <div className="result-panel-header">
          <div>
            <span className="result-panel-kicker">Code Result</span>
            <h3>{statusLabel}</h3>
          </div>
          {judge && (
            <span className="result-panel-score">
              {judge.testsPassed}/{judge.testsTotal}
            </span>
          )}
        </div>
        <p className="result-panel-message">{submissionResult.message}</p>
        {hasRoundEffect && (
          <div className="round-effect">
            <span>Round Result</span>
            <strong>{submissionResult.roundEffect}</strong>
          </div>
        )}
        {renderJudgeDetails(judge)}
      </div>
    );
  }, [renderJudgeDetails]);

  const submissionResultPanel = useMemo(
    () => (result ? renderSubmissionResultPanel(result) : null),
    [renderSubmissionResultPanel, result],
  );

  /**
   * Handle language change in the editor.
   *
   * If the user has written custom code, switching language can erase it. The
   * confirmation prevents accidental solution loss.
   */
  const handleLanguageChange = useCallback((newLanguage) => {
    const nextStarter = getStarterCode(newLanguage);
    const currentStarter = getStarterCode(language);
    const hasCustomCode = code.trim() && code !== currentStarter;

    if (hasCustomCode) {
      setLanguageChangeRequest({ language: newLanguage, starter: nextStarter });
      return;
    }

    setLanguage(newLanguage);
    setCode(nextStarter);
  }, [code, language]);

  const confirmLanguageChange = useCallback(() => {
    if (!languageChangeRequest) return;
    setLanguage(languageChangeRequest.language);
    setCode(languageChangeRequest.starter);
    setLanguageChangeRequest(null);
  }, [languageChangeRequest]);

  const cancelLanguageChange = useCallback(() => {
    setLanguageChangeRequest(null);
  }, []);

  const resolveStarterSubmit = useCallback((confirmed) => {
    starterSubmitResolverRef.current?.(confirmed);
    starterSubmitResolverRef.current = null;
    setShowStarterSubmitModal(false);
  }, []);

  useEffect(() => {
    return () => {
      starterSubmitResolverRef.current?.(false);
      starterSubmitResolverRef.current = null;
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    toggleMute();
  }, [toggleMute]);

  const handleOpenForfeitModal = useCallback(() => {
    setShowForfeitModal(true);
  }, []);

  const handleCloseForfeitModal = useCallback(() => {
    setShowForfeitModal(false);
  }, []);

  const handleCloseLeaveArenaModal = useCallback(() => {
    setShowLeaveArenaModal(false);
  }, []);

  const handleDismissError = useCallback(() => {
    setError("");
  }, []);

  /**
   * Confirmed forfeit.
   *
   * The old behavior emitted a socket event and navigated optimistically. This
   * version waits for the backend HTTP forfeit endpoint before leaving, so the
   * UI and database cannot disagree about whether the match ended.
   */
  const handleForfeit = useCallback(async () => {
    if (!sessionId || forfeiting) return;

    setForfeiting(true);
    setShowForfeitModal(false);
    setShowLeaveArenaModal(false);
    setError("");

    try {
      const response = await api.post(`/api/match/${sessionId}/forfeit`);
      const payload = response.data.data;
      handleForfeitEvent(payload);
    } catch (err) {
      setForfeiting(false);
      setError(
        getErrorMessage(
          err,
          "Failed to forfeit match. Check your connection and try again.",
        ),
      );
    }
  }, [forfeiting, handleForfeitEvent, sessionId]);

  const handleEditorMount = useCallback((editor, monaco) => {
    editorRef.current = editor;

    const model = editor.getModel();
    if (model) {
      monaco.editor.setModelLanguage(model, language);
    }

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      submitHandlerRef.current?.();
    });
  }, [language]);

  // ============================================
  // RENDER: Get Ready Screen
  // ============================================
  if (showGetReady) {
    return <ArenaGetReadyScreen nextRoundNumber={nextRoundNumber} />;
  }

  // ============================================
  // RENDER: Loading
  // ============================================
  if (loading || navigating) {
    return <ArenaLoadingScreen navigating={navigating} />;
  }

  // ============================================
  // RENDER: Main Arena
  // ============================================
  return (
    <div className="arena-page">
      {/* Round Result Overlay */}
      {showRoundResult && roundResultData && (
        <RoundResultOverlay
          roundResultData={roundResultData}
          maxLives={maxLives}
          solo={solo}
        />
      )}

      <ArenaHeader
        phase={phase}
        phaseConstants={PHASE}
        totalTime={totalTime}
        readingTime={readingTime}
        sessionData={sessionData}
        maxLives={maxLives}
        solo={solo}
        opponent={opponent}
        opponentStatus={opponentStatus}
        roundNumber={roundData?.roundNumber}
        totalRounds={totalRounds}
        muted={muted}
        forfeiting={forfeiting}
        onToggleMute={handleToggleMute}
        onForfeitClick={handleOpenForfeitModal}
      />

      {/* Main Content */}
      <div
        className={`arena-content ${
          phase === PHASE.READING ? "arena-content-reading" : ""
        }`}
      >
        <ProblemPanel
          problem={problem}
          phase={phase}
          phaseConstants={PHASE}
          readingTime={readingTime}
          connected={connected}
          reconnectNotice={reconnectNotice}
          error={error}
          result={result}
          submissionResultPanel={submissionResultPanel}
          onDismissError={handleDismissError}
        />

        <ArenaWorkbench
          shouldRenderEditor={shouldRenderEditor}
          navigating={navigating}
          language={language}
          code={code}
          phase={phase}
          phaseConstants={PHASE}
          hasSubmitted={hasSubmitted}
          runResult={runResult}
          runningCode={runningCode}
          connected={connected}
          submitting={submitting}
          submissionPending={submissionPending}
          onCodeChange={setCode}
          onEditorMount={handleEditorMount}
          onLanguageChange={handleLanguageChange}
          onRunCode={handleRunCode}
          onSubmit={handleSubmit}
        />
      </div>

      <ArenaModals
        showForfeitModal={showForfeitModal}
        showLeaveArenaModal={showLeaveArenaModal}
        showLanguageChangeModal={Boolean(languageChangeRequest)}
        showStarterSubmitModal={showStarterSubmitModal}
        forfeiting={forfeiting}
        roundNumber={roundData?.roundNumber}
        totalRounds={totalRounds}
        solo={solo}
        opponent={opponent}
        onConfirmForfeit={handleForfeit}
        onCancelForfeit={handleCloseForfeitModal}
        onCancelLeaveArena={handleCloseLeaveArenaModal}
        onConfirmLanguageChange={confirmLanguageChange}
        onCancelLanguageChange={cancelLanguageChange}
        onConfirmStarterSubmit={() => resolveStarterSubmit(true)}
        onCancelStarterSubmit={() => resolveStarterSubmit(false)}
      />
    </div>
  );
};

export default Arena;
