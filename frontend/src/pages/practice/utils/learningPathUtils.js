export const clampProgress = (value) => Math.max(0, Math.min(100, Number(value) || 0));

export const splitObjectives = (value) =>
  String(value || "")
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 5);

export const flattenLearningPathTopics = (learningPath) =>
  learningPath?.flatMap((level) =>
    (level.topics || []).map((topic) => ({
      ...topic,
      levelName: level.name,
      levelOrder: level.order_num,
      levelId: level.level_id,
    })),
  ) || [];

export const findNextTopic = (topics) =>
  topics.find((topic) => topic.is_unlocked && !topic.progress.completed) || null;

export const getRecommendedTopicId = (nextAction, nextTopic) =>
  nextAction?.target?.conceptId || nextTopic?.concept_id || null;

export const getVisibleLevels = (learningPath, activeLevelId) =>
  activeLevelId === "all"
    ? learningPath || []
    : (learningPath || []).filter(
        (level) => String(level.level_id) === String(activeLevelId),
      );

export const getArenaReadyTopics = (topics, limit = 3) =>
  topics
    .filter((topic) => topic.is_unlocked && topic.readiness?.isReady)
    .slice(0, limit);

export const getCompletedTopicCount = (topics) =>
  topics.filter((topic) => topic.progress.completed).length;

export const getTopicAction = (topic) => {
  if (topic.progress.completed) {
    return { text: "Review", className: "btn-review" };
  }

  if (topic.progress.solved > 0) {
    return { text: "Continue", className: "btn-continue" };
  }

  return { text: "Start", className: "btn-start" };
};

export const getProgressColor = (percent) => {
  if (percent >= 100) return "#16a34a";
  if (percent >= 50) return "#3b82f6";
  if (percent > 0) return "#f59e0b";
  return "#e5e7eb";
};

export const getTopicStatus = (topic) => {
  if (!topic.is_unlocked) return "Locked";
  if (topic.mastery?.status === "mastered" || topic.progress.completed) return "Mastered";
  if (topic.mastery?.status === "strong") return "Strong";
  if (topic.progress.solved > 0) return "In Progress";
  return "Available";
};

export const getTopicStatusTone = (status) => {
  if (status === "Locked") return "is-locked";
  if (status === "Mastered") return "is-success";
  if (status === "Strong" || status === "In Progress") return "is-info";
  return "is-neutral";
};

export const getProgressPercent = (topic) => {
  if (!topic.practice_count) return 0;
  return Math.round((topic.progress.solved / topic.practice_count) * 100);
};

export const getReadinessText = (topic) => {
  if (!topic.is_unlocked) return topic.lock_reason || "Locked";
  if (topic.recovery?.hasRecovery) {
    return `${topic.recovery.count} recovery target${topic.recovery.count === 1 ? "" : "s"}`;
  }
  if (topic.progress.completed) return "Arena-ready";
  if (topic.readiness && !topic.readiness.isReady) {
    return `${topic.readiness.remaining} more to readiness`;
  }
  if (topic.readiness?.isReady) return "Arena-ready";
  if (topic.progress.solved > 0) return "Keep building consistency";
  return "Not started";
};

export const getLevelSummary = (level) => {
  const topics = level.topics || [];
  const completedInLevel = topics.filter((topic) => topic.progress.completed).length;
  const availableInLevel = topics.filter((topic) => topic.is_unlocked).length;

  return {
    topics,
    completedInLevel,
    availableInLevel,
    remainingInLevel: topics.length - completedInLevel,
  };
};

export const getBriefingThreshold = (topic) =>
  topic.readiness?.thresholdPercent || topic.readiness_threshold_percent || 80;
