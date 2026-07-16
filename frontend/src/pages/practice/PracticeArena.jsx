/**
 * PracticeArena.jsx - Practice Coding Interface
 * ---------------------------------------------
 * Calm, supportive coding environment for learning.
 * No timer, no lives, detailed feedback on every submission.
 * Includes concept completion celebration and competitive mode bridge.
 */

import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import LoadingSkeleton from "../../components/LoadingSkeleton/LoadingSkeleton";
import ErrorMessage from "../../components/ErrorMessage/ErrorMessage";
import SubmissionResultModal from "../../components/SubmissionResultModal";
import RewardSummary from "../../components/RewardSummary";
import {
  countSolvedProblems,
  getPracticeStarterCode,
} from "./utils/practiceArenaUtils";
import PracticeCompletionScreen from "./components/PracticeCompletionScreen";
import PracticeEditorPanel from "./components/PracticeEditorPanel";
import PracticeProblemPanel from "./components/PracticeProblemPanel";
import usePracticeProblemSet from "./hooks/usePracticeProblemSet";
import usePracticeReport from "./hooks/usePracticeReport";
import usePracticeSubmission from "./hooks/usePracticeSubmission";
import "./PracticeArena.css";

const PracticeArena = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { conceptId } = useParams();
  const { user } = useAuth();
  const recoveryProblemId = new URLSearchParams(location.search).get("problemId");

  // Problem state
  const [problems, setProblems] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [problem, setProblem] = useState(null);
  const [concept, setConcept] = useState(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [rewardEvents, setRewardEvents] = useState([]);
  const [runResult, setRunResult] = useState(null);
  const [runningCode, setRunningCode] = useState(false);
  const [progressStage, setProgressStage] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [reviewingAcceptedCode, setReviewingAcceptedCode] = useState(false);

  // Completion state
  const [showCompletion, setShowCompletion] = useState(false);
  const [allSolved, setAllSolved] = useState(false);

  // Mini celebration state
  const [showMiniCelebration, setShowMiniCelebration] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  // Editor ref
  const editorRef = useRef(null);
  const problemStartedAtRef = useRef(Date.now());
  const codeRef = useRef("");
  const problemRef = useRef(null);
  const languageRef = useRef("cpp");
  const submitHandlerRef = useRef(null);
  const submitLockRef = useRef(false);

  // Solution reveal state
  const [showSolution, setShowSolution] = useState(false);
  const [attemptCount, setAttemptCount] = useState(0);
  const [sessionAttemptCount, setSessionAttemptCount] = useState(0);

  // Language state
  const [language, setLanguage] = useState("cpp");

  useEffect(() => {
    codeRef.current = code;
  }, [code]);

  useEffect(() => {
    problemRef.current = problem;
  }, [problem]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  // Check if all problems are solved
  useEffect(() => {
    if (problems.length > 0) {
      const solved = problems.every(
        (p) => p.user_progress?.status === "solved",
      );
      setAllSolved(solved);
    }
  }, [problems]);

  useEffect(() => {
    if (allSolved && feedback?.type === "correct") {
      const timer = setTimeout(() => setShowCompletion(true), 1500);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [allSolved, feedback]);

  // Load default language template on initial mount
  useEffect(() => {
    setCode(getPracticeStarterCode(language));
  }, []); // Empty dependency array = runs once on mount

  usePracticeProblemSet({
    api,
    conceptId,
    userId: user?.user_id,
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
  });

  const { handleRunCode, handleSubmit } = usePracticeSubmission({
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
  });

  const {
    closeReport,
    reportCategory,
    reportMessage,
    reportNotice,
    reportOpen,
    reportSubmitting,
    setReportCategory,
    setReportMessage,
    submitReport,
    toggleReport,
  } = usePracticeReport({
    api,
    problem,
  });

  /**
   * Handle language change in the editor.
   * Loads boilerplate templates for the active production language.
   *
   * @param {string} newLanguage - The selected language
   */
  const handleLanguageChange = (newLanguage) => {
    setLanguage(newLanguage);
    setRunResult(null);

    setCode(getPracticeStarterCode(newLanguage));
  };

  /**
   * Skip the current problem.
   */
  const handleSkip = async () => {
    try {
      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - problemStartedAtRef.current) / 1000),
      );
      await api.post("/api/practice/skip", {
        problemId: problem.problem_id,
        timeSpentSeconds: durationSeconds,
        skipReason: attemptCount > 0 ? "after_attempt" : "before_attempt",
      });
      goToNext();
    } catch (err) {
      setError("Failed to skip problem.");
    }
  };

  /**
   * Go to the next problem.
   */
  const goToNext = () => {
    if (currentIndex < problems.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  /**
   * Go to the previous problem.
   */
  const goToPrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  /**
   * Navigate to lobby with this concept pre-selected for a competitive match.
   */
  const handleCompete = () => {
    navigate("/lobby", {
      state: {
        preSelectedConcept: conceptId,
        conceptName: concept?.name,
      },
    });
  };

  /**
   * Dismiss completion screen and go to next concept or back to learning path.
   */
  const handleContinueLearning = () => {
    setShowCompletion(false);
    navigate("/practice");
  };

  const handleCorrectPrimary = () => {
    setShowMiniCelebration(false);
    setCelebrating(false);
    setReviewingAcceptedCode(false);

    if (currentIndex < problems.length - 1) {
      setCurrentIndex(currentIndex + 1);
      return;
    }

    setShowCompletion(true);
  };

  const handleCorrectSecondary = () => {
    setShowMiniCelebration(false);
    setCelebrating(false);
    setReviewingAcceptedCode(true);

    window.setTimeout(() => {
      editorRef.current?.focus?.();
    }, 80);
  };

  /**
   * Handle editor mount.
   */
  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;

    // Force Monaco to detect the correct language for syntax highlighting
    const model = editor.getModel();
    if (model) {
      monaco.editor.setModelLanguage(model, language);
    }

    // Ctrl+Enter shortcut to submit code
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      submitHandlerRef.current?.();
    });
  };

  // ============================================
  // RENDER: Concept Complete Celebration
  // ============================================
  if (showCompletion) {
    return (
      <PracticeCompletionScreen
        concept={concept}
        onCompete={handleCompete}
        onContinueLearning={handleContinueLearning}
        problemsCount={problems.length}
      />
    );
  }

  // ============================================
  // RENDER: Loading
  // ============================================
  if (loading && !problem) {
    return (
      <div className="practice-arena-page">
        <div className="practice-arena-loading">
          <LoadingSkeleton variant="card" lines={6} />
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER: Error
  // ============================================
  if (error && !problem) {
    return (
      <div className="practice-arena-page">
        <div className="practice-arena-container">
          <ErrorMessage message={error} onDismiss={() => setError("")} />
          <button
            className="btn btn-secondary"
            onClick={() => navigate("/practice")}
          >
            ← Back to Learning Path
          </button>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER: Main Arena
  // ============================================
  return (
    <div className="practice-arena-page">
      {/* Top Bar */}
      <header className="practice-arena-header">
        <div className="pa-header-left">
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => navigate("/practice")}
            aria-label="Back to learning path"
          >
            <ArrowLeft size={15} />
            <span>Back</span>
          </button>
          <span className="pa-concept-name">{concept?.name || "Practice"}</span>
        </div>
        <div className="pa-header-right">
          <span className="pa-progress">
            Problem {currentIndex + 1} of {problems.length}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <div className="practice-arena-content">
        <PracticeProblemPanel
          concept={concept}
          currentIndex={currentIndex}
          error={error}
          feedback={feedback}
          onClearError={() => setError("")}
          onCloseReport={closeReport}
          onContinueAccepted={handleCorrectPrimary}
          onDismissReview={() => setReviewingAcceptedCode(false)}
          onGoNext={goToNext}
          onGoPrevious={goToPrevious}
          onReportCategoryChange={setReportCategory}
          onReportMessageChange={setReportMessage}
          onReportSubmit={submitReport}
          onReportToggle={toggleReport}
          onRevealSolution={() => setShowSolution(true)}
          onSelectProblem={setCurrentIndex}
          onToggleHint={() => setShowHint((visible) => !visible)}
          problem={problem}
          progressStage={progressStage}
          problems={problems}
          reportCategory={reportCategory}
          reportMessage={reportMessage}
          reportNotice={reportNotice}
          reportOpen={reportOpen}
          reportSubmitting={reportSubmitting}
          reviewingAcceptedCode={reviewingAcceptedCode}
          sessionAttemptCount={sessionAttemptCount}
          showHint={showHint}
          showSolution={showSolution}
        />

        <PracticeEditorPanel
          code={code}
          language={language}
          onCodeChange={setCode}
          onLanguageChange={handleLanguageChange}
          onMount={handleEditorMount}
          onRunCode={handleRunCode}
          onSkip={handleSkip}
          onSubmit={handleSubmit}
          problem={problem}
          runResult={runResult}
          runningCode={runningCode}
          submitting={submitting}
        />
      </div>

      <SubmissionResultModal
        open={showMiniCelebration && !showCompletion}
        mode="practice"
        title="Correct"
        message={
          feedback?.explanation ||
          problem?.explanation ||
          "Your solution passed the official checks for this practice problem."
        }
        details={[
          {
            label: "Problem",
            value: `${currentIndex + 1} of ${problems.length}`,
          },
          {
            label: "Topic",
            value: concept?.name || "Practice",
          },
          {
            label: "Progress",
            value: `${countSolvedProblems(problems, {
              currentIndex,
              celebrating,
            })}/${problems.length} solved`,
          },
        ]}
        primaryLabel={
          currentIndex < problems.length - 1 ? "Next Problem" : "Finish Topic"
        }
        secondaryLabel="Review Code"
        onPrimary={handleCorrectPrimary}
        onSecondary={handleCorrectSecondary}
      >
        <RewardSummary rewards={rewardEvents} userId={user?.user_id} compact />
      </SubmissionResultModal>
    </div>
  );
};

export default PracticeArena;
