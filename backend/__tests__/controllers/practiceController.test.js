const { mockRequest, mockResponse, mockNext, createTestProblem } = require("../helpers/setup");

jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../services/executionEngineService", () => ({
  normalizeLanguage: jest.fn((language) => language || "cpp"),
  isLanguageSupported: jest.fn(() => true),
  run: jest.fn(),
}));

jest.mock("../../services/rewardService", () => ({
  ACHIEVEMENTS: {
    firstPracticeSolve: { id: "first_practice_solve" },
    firstConceptMastered: { id: "first_concept_mastered" },
  },
  awardPracticeSolve: jest.fn(),
  awardAchievement: jest.fn(),
  awardConceptCompletion: jest.fn(),
}));

jest.mock("../../services/practiceRecoveryService", () => ({
  getRecoveryQueue: jest.fn(),
}));

jest.mock("../../services/recommendationService", () => ({
  getUserNextAction: jest.fn(),
}));

jest.mock("../../services/activityService", () => ({
  recordEvent: jest.fn(),
}));

jest.mock("../../services/accountService", () => ({
  reportContent: jest.fn(),
}));

jest.mock("../../services/notificationService", () => ({
  notifyAdminsContentReport: jest.fn(),
}));

const db = require("../../config/database");
const executionEngine = require("../../services/executionEngineService");
const rewardService = require("../../services/rewardService");
const activityService = require("../../services/activityService");
const accountService = require("../../services/accountService");
const notificationService = require("../../services/notificationService");
const practiceController = require("../../controllers/practiceController");

describe("Practice Controller", () => {
  let req;
  let res;
  let next;

  beforeEach(() => {
    req = mockRequest({
      user: { userId: 7 },
      body: {
        problemId: 42,
        code: "int main(){return 0;}",
        language: "cpp",
        timeSpentSeconds: 12,
      },
    });

    res = mockResponse();
    next = mockNext();

    jest.clearAllMocks();

    executionEngine.normalizeLanguage.mockImplementation((language) => language || "cpp");
    executionEngine.isLanguageSupported.mockReturnValue(true);

    rewardService.awardPracticeSolve.mockResolvedValue(null);
    rewardService.awardAchievement.mockResolvedValue(null);
    rewardService.awardConceptCompletion.mockResolvedValue(null);

    activityService.recordEvent.mockResolvedValue(1);

    accountService.reportContent.mockResolvedValue({
      reportId: 11,
      status: "open",
    });

    notificationService.notifyAdminsContentReport.mockResolvedValue(null);
  });

  test("does not downgrade a solved practice problem after a later failed submit", async () => {
    const problem = createTestProblem({
      problem_id: 42,
      concept_id: 9,
      difficulty: "Easy",
      xp_reward: 10,
      points: 100,
      problem_type: "practice",
      readiness_threshold_percent: 80,
    });

    executionEngine.run.mockResolvedValue({
      status: "WRONG_ANSWER",
      results: [{ passed: false, input: "1", expected: "2", output: "3" }],
      testsTotal: 1,
      totalTime: 5,
    });

    db.query
      .mockResolvedValueOnce([[problem]])
      .mockResolvedValueOnce([[{ progress_id: 1, status: "solved", attempts: 2 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([
        [
          {
            solved: 1,
            attempted: 1,
            skipped: 0,
            failed_attempts: 0,
            high_attempt_problems: 0,
          },
        ],
      ])
      .mockResolvedValueOnce([[{ practice_problem_count: 1 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    await practiceController.submitSolution(req, res, next);

    const progressUpdate = db.query.mock.calls.find(([sql]) =>
      String(sql).includes("UPDATE user_practice_progress"),
    );

    expect(progressUpdate).toBeDefined();
    expect(progressUpdate[1][0]).toBe("solved");
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({ correct: false, status: "attempted" }),
      }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  test("does not downgrade a solved practice problem when skipped later", async () => {
    req.body = {
      problemId: 42,
      timeSpentSeconds: 8,
      skipReason: "after_attempt",
    };

    db.query
      .mockResolvedValueOnce([[{ concept_id: 9 }]])
      .mockResolvedValueOnce([[{ progress_id: 1, status: "solved" }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([
        [
          {
            solved: 1,
            attempted: 1,
            skipped: 0,
            failed_attempts: 0,
            high_attempt_problems: 0,
          },
        ],
      ])
      .mockResolvedValueOnce([[{ practice_problem_count: 1 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    await practiceController.skipProblem(req, res, next);

    const progressUpdate = db.query.mock.calls.find(([sql]) =>
      String(sql).includes("UPDATE user_practice_progress"),
    );

    expect(progressUpdate).toBeDefined();
    expect(String(progressUpdate[0])).toContain("IF(status = 'solved', status, 'skipped')");
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        message: "Problem skipped",
      }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  test("creates a content report for the active learner", async () => {
    req.body = {
      problemId: 42,
      category: "test_case",
      context: "practice",
      message: "The expected output does not match the visible case.",
    };

    await practiceController.reportContent(req, res, next);

    expect(accountService.reportContent).toHaveBeenCalledWith({
      userId: 7,
      problemId: 42,
      testCaseId: undefined,
      context: "practice",
      category: "test_case",
      message: "The expected output does not match the visible case.",
    });

    expect(activityService.recordEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        req,
        userId: 7,
        eventType: "content_report_created",
        context: "practice",
        entityType: "problem",
        entityId: 42,
        metadata: expect.objectContaining({
          reportId: 11,
          category: "test_case",
        }),
      }),
    );

    expect(notificationService.notifyAdminsContentReport).toHaveBeenCalledWith({
      reportId: 11,
      userId: 7,
      problemId: 42,
      category: "test_case",
    });

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({ reportId: 11 }),
      }),
    );
    expect(next).not.toHaveBeenCalled();
  });
});