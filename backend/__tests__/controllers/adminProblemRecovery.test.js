const { mockRequest, mockResponse, mockNext } = require("../helpers/setup");

jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../services/healthService", () => ({
  liveness: jest.fn(),
  readiness: jest.fn(),
}));

jest.mock("../../services/auditService", () => ({
  recordAdminAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../utils/testCaseUtils", () => ({
  normalizeInputData: jest.fn((value) => value),
  normalizeExpectedOutput: jest.fn((value) => value),
}));

const db = require("../../config/database");
const auditService = require("../../services/auditService");
const adminContentController = require("../../controllers/admin/contentController");

const adminUser = {
  userId: 7,
  user_id: 7,
  username: "operator",
  is_admin: true,
  admin_role: "admin",
};

describe("Admin problem recovery", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("lists archived problems with archive metadata", async () => {
    const archivedAt = new Date("2026-06-06T08:00:00Z");
    const archivedProblem = {
      problem_id: 12,
      title: "Archived Two Sum",
      concept_name: "Arrays",
      archived_at: archivedAt,
      archive_reason: "Duplicate content",
      archived_by_username: "owner",
    };
    db.query.mockResolvedValueOnce([[archivedProblem]]);

    const req = mockRequest({ user: adminUser });
    const res = mockResponse();
    const next = mockNext();

    await adminContentController.getArchivedProblems(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledTimes(1);
    expect(db.query.mock.calls[0][0]).toContain("WHERE p.archived_at IS NOT NULL");
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: [archivedProblem],
    });
  });

  test("restores an archived problem and records an audit event", async () => {
    db.query
      .mockResolvedValueOnce([[
        {
          problem_id: 12,
          title: "Archived Two Sum",
          archived_at: new Date("2026-06-06T08:00:00Z"),
          archive_reason: "Duplicate content",
        },
      ]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const req = mockRequest({
      user: adminUser,
      params: { id: "12" },
    });
    const res = mockResponse();
    const next = mockNext();

    await adminContentController.restoreProblem(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledTimes(2);
    expect(db.query.mock.calls[1][0]).toContain("archived_at = NULL");
    expect(db.query.mock.calls[1][0]).toContain("archived_by = NULL");
    expect(db.query.mock.calls[1][0]).toContain("archive_reason = NULL");
    expect(auditService.recordAdminAction).toHaveBeenCalledWith(
      req,
      expect.objectContaining({
        action: "problem.restore",
        entityType: "problem",
        entityId: "12",
      }),
    );
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      message: "Problem restored successfully",
    });
  });

  test("rejects restore when the problem is already active", async () => {
    db.query.mockResolvedValueOnce([[
      {
        problem_id: 12,
        title: "Active Two Sum",
        archived_at: null,
        archive_reason: null,
      },
    ]]);

    const req = mockRequest({
      user: adminUser,
      params: { id: "12" },
    });
    const res = mockResponse();
    const next = mockNext();

    await adminContentController.restoreProblem(req, res, next);

    expect(res.json).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Problem is already active",
        statusCode: 400,
        errorCode: "PROBLEM_ALREADY_ACTIVE",
      }),
    );
  });
});
