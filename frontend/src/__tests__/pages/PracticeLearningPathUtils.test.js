import {
  clampProgress,
  findNextTopic,
  flattenLearningPathTopics,
  getArenaReadyTopics,
  getBriefingThreshold,
  getCompletedTopicCount,
  getLevelSummary,
  getProgressColor,
  getProgressPercent,
  getReadinessText,
  getRecommendedTopicId,
  getTopicAction,
  getTopicStatus,
  getTopicStatusTone,
  getVisibleLevels,
  splitObjectives,
} from "../../pages/practice/utils/learningPathUtils";

const levelOne = {
  level_id: 1,
  name: "Foundations",
  order_num: 1,
  is_unlocked: true,
  topics: [
    {
      concept_id: 10,
      name: "Arrays",
      is_unlocked: true,
      practice_count: 4,
      progress: { solved: 4, completed: true },
      readiness: { isReady: true },
    },
    {
      concept_id: 20,
      name: "Strings",
      is_unlocked: true,
      practice_count: 5,
      progress: { solved: 2, completed: false },
      readiness: { isReady: false, remaining: 2 },
      recovery: { hasRecovery: true, count: 1 },
    },
  ],
};

const levelTwo = {
  level_id: 2,
  name: "Intermediate",
  order_num: 2,
  is_unlocked: false,
  lock_reason: "Complete foundations",
  topics: [
    {
      concept_id: 30,
      name: "Graphs",
      is_unlocked: false,
      practice_count: 3,
      progress: { solved: 0, completed: false },
    },
  ],
};

describe("PracticeLearningPath pure helpers", () => {
  test("clamps and splits display values safely", () => {
    expect(clampProgress(140)).toBe(100);
    expect(clampProgress(-12)).toBe(0);
    expect(clampProgress("44")).toBe(44);
    expect(splitObjectives("Read; Solve ; ; Reflect; Test; Ship; Extra")).toEqual([
      "Read",
      "Solve",
      "Reflect",
      "Test",
      "Ship",
    ]);
  });

  test("flattens levels and chooses visible levels", () => {
    const topics = flattenLearningPathTopics([levelOne, levelTwo]);

    expect(topics[0]).toMatchObject({
      concept_id: 10,
      levelName: "Foundations",
      levelOrder: 1,
      levelId: 1,
    });
    expect(getVisibleLevels([levelOne, levelTwo], "all")).toEqual([
      levelOne,
      levelTwo,
    ]);
    expect(getVisibleLevels([levelOne, levelTwo], 2)).toEqual([levelTwo]);
  });

  test("finds next and recommended topics", () => {
    const topics = flattenLearningPathTopics([levelOne, levelTwo]);
    const nextTopic = findNextTopic(topics);

    expect(nextTopic.concept_id).toBe(20);
    expect(getRecommendedTopicId(null, nextTopic)).toBe(20);
    expect(
      getRecommendedTopicId({ target: { conceptId: 99 } }, nextTopic),
    ).toBe(99);
  });

  test("summarizes readiness, status, and progress per topic", () => {
    const [completeTopic, recoveryTopic] = levelOne.topics;

    expect(getTopicAction(completeTopic)).toEqual({
      text: "Review",
      className: "btn-review",
    });
    expect(getTopicAction(recoveryTopic)).toEqual({
      text: "Continue",
      className: "btn-continue",
    });
    expect(getProgressPercent(recoveryTopic)).toBe(40);
    expect(getProgressColor(40)).toBe("#f59e0b");
    expect(getTopicStatus(completeTopic)).toBe("Mastered");
    expect(getTopicStatusTone("In Progress")).toBe("is-info");
    expect(getReadinessText(recoveryTopic)).toBe("1 recovery target");
    expect(getReadinessText(levelTwo.topics[0])).toBe("Locked");
  });

  test("summarizes level and arena-ready topic counts", () => {
    const topics = flattenLearningPathTopics([levelOne, levelTwo]);
    const summary = getLevelSummary(levelOne);

    expect(summary).toMatchObject({
      completedInLevel: 1,
      availableInLevel: 2,
      remainingInLevel: 1,
    });
    expect(getCompletedTopicCount(topics)).toBe(1);
    expect(getArenaReadyTopics(topics)).toEqual([expect.objectContaining({ concept_id: 10 })]);
  });

  test("falls back to default briefing threshold", () => {
    expect(
      getBriefingThreshold({
        readiness: { thresholdPercent: 75 },
      }),
    ).toBe(75);
    expect(getBriefingThreshold({ readiness_threshold_percent: 60 })).toBe(60);
    expect(getBriefingThreshold({})).toBe(80);
  });
});
