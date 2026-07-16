const { mockRequest, mockResponse, mockNext } = require("../helpers/setup");

jest.mock("../../services/contentReportService", () => ({
  listReports: jest.fn(),
  updateReportStatus: jest.fn(),
}));

jest.mock("../../services/auditService", () => ({
  recordAdminAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../config/logger", () => ({
  error: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
}));

const contentReportService = require("../../services/contentReportService");
const auditService = require("../../services/auditService");
const controller = require("../../controllers/admin/contentReportsController");

const contentAdmin = {
  userId: 7,
  user_id: 7,
  username: "content-admin",
  is_admin: true,
  admin_role: "admin",
};

describe("admin contentReportsController", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("lists content reports with filters and paging", async () => {
    contentReportService.listReports.mockResolvedValueOnce({
      reports: [{ reportId: 11, status: "open" }],
      summary: { open: 1, total: 1 },
      meta: { limit: 25, offset: 0, count: 1, hasMore: false },
    });

    const req = mockRequest({
      user: contentAdmin,
      query: { status: "open", category: "test_case", search: "Loop" },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.getContentReports(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(contentReportService.listReports).toHaveBeenCalledWith({
      limit: 25,
      offset: 0,
      status: "open",
      category: "test_case",
      search: "Loop",
    });
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: [{ reportId: 11, status: "open" }],
      summary: { open: 1, total: 1 },
      meta: { limit: 25, offset: 0, count: 1, hasMore: false },
    });
  });

  test("updates content report status and records audit", async () => {
    contentReportService.updateReportStatus.mockResolvedValueOnce({
      reportId: 11,
      status: "resolved",
      problemId: 42,
      category: "test_case",
    });

    const req = mockRequest({
      user: contentAdmin,
      params: { id: "11" },
      body: { status: "resolved", adminNotes: "Fixed." },
    });
    const res = mockResponse();
    const next = mockNext();

    await controller.updateContentReportStatus(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(contentReportService.updateReportStatus).toHaveBeenCalledWith({
      reportId: "11",
      status: "resolved",
      adminNotes: "Fixed.",
    });
    expect(auditService.recordAdminAction).toHaveBeenCalledWith(
      req,
      expect.objectContaining({
        action: "content_report.update_status",
        entityType: "content_report",
        entityId: 11,
      }),
    );
    expect(res.json.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        success: true,
        message: "Report updated.",
      }),
    );
  });
});
