const { mockRequest, mockResponse, mockNext } = require("../helpers/setup");

jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../services/auditService", () => ({
  recordAdminAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../services/referenceDataCache", () => ({
  getOrSet: jest.fn((key, loader) => loader()),
  invalidate: jest.fn(),
}));

jest.mock("../../services/contentReportService", () => ({
  listReports: jest.fn(),
  updateReportStatus: jest.fn(),
}));

jest.mock("../../services/problemExecutionCache", () => ({
  invalidate: jest.fn(),
  invalidateProblem: jest.fn(),
}));

jest.mock("../../config/logger", () => ({
  error: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
}));

jest.mock("../../utils/testCaseUtils", () => ({
  normalizeInputData: jest.fn((value) => `normalized:${value}`),
  normalizeExpectedOutput: jest.fn((value) => `expected:${value}`),
}));

const db = require("../../config/database");
const auditService = require("../../services/auditService");
const referenceDataCache = require("../../services/referenceDataCache");
const testCaseUtils = require("../../utils/testCaseUtils");
const adminContentController = require("../../controllers/admin/contentController");

const contentAdmin = {
  userId: 7,
  user_id: 7,
  username: "content-admin",
  is_admin: true,
  admin_role: "admin",
};

describe("admin contentController", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("creates concepts, invalidates curriculum caches, and records audit", async () => {
    db.query.mockResolvedValueOnce([{ insertId: 12 }]);

    const req = mockRequest({
      user: contentAdmin,
      body: {
        name: "Pointers",
        description: "Memory addresses",
        level_id: 3,
      },
    });
    const res = mockResponse();
    const next = mockNext();

    await adminContentController.createConcept(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query.mock.calls[0][0]).toContain("INSERT INTO concepts");
    expect(referenceDataCache.invalidate).toHaveBeenCalledWith(
      "admin:concepts",
      "admin:levels",
      "lobby:conceptsWithCount",
      "practice:learningPath:published",
    );
    expect(auditService.recordAdminAction).toHaveBeenCalledWith(
      req,
      expect.objectContaining({ action: "concept.create", entityId: 12 }),
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test("creates normalized test cases and records audit", async () => {
    testCaseUtils.normalizeInputData.mockReturnValue("normalized:1 2");
    testCaseUtils.normalizeExpectedOutput.mockReturnValue("expected:3");
    db.query
      .mockResolvedValueOnce([[{ problem_format: "script", function_signature: null }]])
      .mockResolvedValueOnce([{ insertId: 99 }]);

    const req = mockRequest({
      user: contentAdmin,
      params: { problemId: "45" },
      body: {
        input_data: "1 2",
        expected_output: "3",
        is_secret: true,
      },
    });
    const res = mockResponse();
    const next = mockNext();

    await adminContentController.createTestCase(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query.mock.calls[1][0]).toContain("INSERT INTO test_cases");
    expect(db.query.mock.calls[1][1]).toEqual(["45", "normalized:1 2", "expected:3", true]);
    expect(auditService.recordAdminAction).toHaveBeenCalledWith(
      req,
      expect.objectContaining({ action: "test_case.create", entityId: 99 }),
    );
  });

  test("bulk import skips duplicate problems and records duplicate summary", async () => {
    db.query
      .mockResolvedValueOnce([[{ concept_id: 3, name: "Arrays" }]])
      .mockResolvedValueOnce([[{ problem_id: 88 }]]);

    const req = mockRequest({
      user: contentAdmin,
      body: {
        problems: [
          {
            title: "Two Sum",
            description: "Find pair",
            difficulty: "Easy",
            concept_name: "Arrays",
            test_cases: [{ input_data: "1 2", expected_output: "3", is_secret: false }],
          },
        ],
      },
    });
    const res = mockResponse();
    const next = mockNext();

    await adminContentController.bulkImportProblems(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledTimes(2);
    expect(referenceDataCache.invalidate).not.toHaveBeenCalled();
    expect(auditService.recordAdminAction).toHaveBeenCalledWith(
      req,
      expect.objectContaining({
        action: "problem.bulk_import",
        metadata: expect.objectContaining({ imported: 0, skipped: 1, duplicates: 1 }),
      }),
    );
    expect(res.status).toHaveBeenCalledWith(207);
    expect(res.json.mock.calls[0][0].data.duplicates).toBe(1);
  });
});
