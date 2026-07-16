/**
 * PracticeLearningPath.jsx - Learning Path View
 * ---------------------------------------------
 * Guided curriculum map with progress, unlock state, topic briefing,
 * and a strong next-action experience for practice mode.
 */

import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header/Header";
import ArenaReadyTopics from "./components/learningPath/ArenaReadyTopics";
import LearningLevelStack from "./components/learningPath/LearningLevelStack";
import LearningLevelTabs from "./components/learningPath/LearningLevelTabs";
import LearningPathHero from "./components/learningPath/LearningPathHero";
import {
  LearningPathErrorState,
  LearningPathLoadingState,
} from "./components/learningPath/LearningPathStates";
import TopicBriefingScreen from "./components/learningPath/TopicBriefingScreen";
import { useLearningPath } from "./hooks/useLearningPath";
import {
  clampProgress,
  findNextTopic,
  flattenLearningPathTopics,
  getArenaReadyTopics,
  getCompletedTopicCount,
  getRecommendedTopicId,
  getVisibleLevels,
} from "./utils/learningPathUtils";
import "./PracticeLearningPath.css";

const PracticeLearningPath = () => {
  const navigate = useNavigate();
  const [activeLevelId, setActiveLevelId] = useState("all");
  const [explanationConcept, setExplanationConcept] = useState(null);
  const {
    learningPath,
    overallProgress,
    totalSolved,
    totalProblems,
    nextAction,
    loading,
    error,
    setError,
    fetchLearningPath,
  } = useLearningPath();

  const allTopics = useMemo(
    () => flattenLearningPathTopics(learningPath),
    [learningPath],
  );
  const nextTopic = useMemo(() => findNextTopic(allTopics), [allTopics]);
  const recommendedTopicId = getRecommendedTopicId(nextAction, nextTopic);
  const clampedOverallProgress = clampProgress(overallProgress);
  const completedTopics = getCompletedTopicCount(allTopics);
  const visibleLevels = getVisibleLevels(learningPath, activeLevelId);
  const arenaReadyTopics = getArenaReadyTopics(allTopics);

  const handleShowExplanation = (topic) => {
    setExplanationConcept(topic);
  };

  const handleBackFromExplanation = () => {
    setExplanationConcept(null);
  };

  const handleStartConcept = (conceptId) => {
    navigate(`/practice/${conceptId}`);
  };

  const handleStartBriefedConcept = () => {
    if (explanationConcept) {
      handleStartConcept(explanationConcept.concept_id);
    }
    setExplanationConcept(null);
  };

  const handleNextAction = () => {
    if (nextAction?.route) {
      navigate(nextAction.route);
      return;
    }

    if (nextTopic) {
      nextTopic.progress.solved === 0
        ? handleShowExplanation(nextTopic)
        : handleStartConcept(nextTopic.concept_id);
    }
  };

  const handleStartArena = (topic) => {
    navigate("/lobby", {
      state: {
        preSelectedConcept: topic.concept_id,
        conceptName: topic.name,
      },
    });
  };

  if (explanationConcept) {
    return (
      <TopicBriefingScreen
        topic={explanationConcept}
        onBack={handleBackFromExplanation}
        onStartPractice={handleStartBriefedConcept}
        onRefresh={fetchLearningPath}
      />
    );
  }

  if (loading) {
    return <LearningPathLoadingState onRefresh={fetchLearningPath} />;
  }

  if (error) {
    return (
      <LearningPathErrorState
        error={error}
        onDismiss={() => setError("")}
        onRefresh={fetchLearningPath}
      />
    );
  }

  return (
    <div className="practice-learning-page product-page-shell">
      <Header title="Practice Mode" onRefresh={fetchLearningPath} />

      <div className="practice-container product-container">
        <LearningPathHero
          completedTopics={completedTopics}
          nextAction={nextAction}
          nextTopic={nextTopic}
          overallProgress={clampedOverallProgress}
          onNextAction={handleNextAction}
          totalProblems={totalProblems}
          totalSolved={totalSolved}
        />

        <LearningLevelTabs
          activeLevelId={activeLevelId}
          levels={learningPath}
          overallProgress={clampedOverallProgress}
          onSelectLevel={setActiveLevelId}
        />

        <ArenaReadyTopics
          topics={arenaReadyTopics}
          onStartArena={handleStartArena}
        />

        <LearningLevelStack
          levels={visibleLevels}
          recommendedTopicId={recommendedTopicId}
          onShowBriefing={handleShowExplanation}
          onStartConcept={handleStartConcept}
        />
      </div>
    </div>
  );
};

export default PracticeLearningPath;
