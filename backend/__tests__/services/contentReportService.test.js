jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

const db = require("../../config/database");
const contentReportService = require("../../services/contentReportService");

describe("contentReportService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("lists content reports with filters and summary counts", async () => {
    db.query
      .mockResolvedValueOnce([[{
        report_id: 11,
        user_id: 7,
        username: "Ada",
        email: "ada@example.com",
        problem_id: 42,
        problem_title: "Loop Sum",
        concept_id: 3,
        concept_name: "Loops",
        test_case_id: null,
        input_data: null,
        expected_output: null,
        context: "practice",
        category: "problem_statement",
        message: "Prompt is unclear.",
        status: "open",
        admin_notes: null,
        created_at: "2026-06-21 10:00:00",
        updated_at: "2026-06-21 10:00:00",
      }]])
      .mockResolvedValueOnce([[{ status: "open", count: 2 }, { status: "resolved", count: 1 }]]);

    const result = await contentReportService.listReports({
      status: "open",
      search: "Loop",
      limit: 10,
      offset: 0,
    });

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("FROM content_reports cr"),
      expect.arrayContaining(["open", "%Loop%", 11, 0]),
    );
    expect(result.reports).toEqual([
      expect.objectContaining({
        reportId: 11,
        username: "Ada",
        problemTitle: "Loop Sum",
        message: "Prompt is unclear.",
      }),
    ]);
    expect(result.summary).toEqual(
      expect.objectContaining({
        open: 2,
        resolved: 1,
        total: 3,
      }),
    );
  });

  test("updates report status and returns the hydrated report", async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[{
        report_id: 11,
        user_id: 7,
        username: "Ada",
        email: "ada@example.com",
        problem_id: 42,
        problem_title: "Loop Sum",
        concept_id: 3,
        concept_name: "Loops",
        test_case_id: null,
        input_data: null,
        expected_output: null,
        context: "practice",
        category: "test_case",
        message: "Expected output seems wrong.",
        status: "resolved",
        admin_notes: "Fixed visible case.",
        created_at: "2026-06-21 10:00:00",
        updated_at: "2026-06-21 10:30:00",
      }]]);

    const report = await contentReportService.updateReportStatus({
      reportId: 11,
      status: "resolved",
      adminNotes: "  Fixed visible case.  ",
    });

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE content_reports"),
      ["resolved", "Fixed visible case.", 11],
    );
    expect(report).toEqual(
      expect.objectContaining({
        reportId: 11,
        status: "resolved",
        adminNotes: "Fixed visible case.",
      }),
    );
  });

  test("rejects invalid report status", async () => {
    await expect(
      contentReportService.updateReportStatus({
        reportId: 11,
        status: "ignored",
      }),
    ).rejects.toMatchObject({ errorCode: "INVALID_REPORT_STATUS" });

    expect(db.query).not.toHaveBeenCalled();
  });
});
