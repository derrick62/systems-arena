const db = require("../config/database");
const { AppError } = require("../middleware/errorHandler");

const VALID_STATUSES = new Set(["open", "reviewing", "resolved", "dismissed"]);
const VALID_CATEGORIES = new Set([
  "problem_statement",
  "test_case",
  "expected_output",
  "hint",
  "solution",
  "other",
]);

const toNumber = (value) => Number(value || 0);

const normalizePaging = ({ limit = 25, offset = 0 } = {}) => ({
  limit: Math.min(Math.max(parseInt(limit, 10) || 25, 1), 100),
  offset: Math.max(parseInt(offset, 10) || 0, 0),
});

const normalizeStatus = (status, fallback = null) => {
  const value = String(status || "").trim();
  if (VALID_STATUSES.has(value)) return value;
  return fallback;
};

const normalizeCategory = (category) => {
  const value = String(category || "").trim();
  return VALID_CATEGORIES.has(value) ? value : null;
};

const mapReport = (row) => ({
  reportId: row.report_id,
  userId: row.user_id,
  username: row.username,
  userEmail: row.email,
  problemId: row.problem_id,
  problemTitle: row.problem_title,
  conceptId: row.concept_id,
  conceptName: row.concept_name,
  testCaseId: row.test_case_id,
  testInput: row.input_data,
  testExpectedOutput: row.expected_output,
  context: row.context,
  category: row.category,
  message: row.message,
  status: row.status,
  adminNotes: row.admin_notes,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const listReports = async ({
  status = "open",
  category = null,
  search = "",
  limit = 25,
  offset = 0,
} = {}) => {
  const paging = normalizePaging({ limit, offset });
  const filters = [];
  const params = [];
  const normalizedStatus = normalizeStatus(status, status === "all" ? "all" : "open");
  const normalizedCategory = normalizeCategory(category);
  const searchTerm = String(search || "").trim();

  if (normalizedStatus && normalizedStatus !== "all") {
    filters.push("cr.status = ?");
    params.push(normalizedStatus);
  }

  if (normalizedCategory) {
    filters.push("cr.category = ?");
    params.push(normalizedCategory);
  }

  if (searchTerm) {
    filters.push(`(
      cr.message LIKE ?
      OR p.title LIKE ?
      OR c.name LIKE ?
      OR u.username LIKE ?
      OR u.email LIKE ?
    )`);
    const like = `%${searchTerm}%`;
    params.push(like, like, like, like, like);
  }

  const whereClause = filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "";
  const orderClause =
    normalizedStatus && normalizedStatus !== "all"
      ? "cr.created_at DESC, cr.report_id DESC"
      : "FIELD(cr.status, 'open', 'reviewing', 'resolved', 'dismissed'), cr.created_at DESC, cr.report_id DESC";

  const [rows] = await db.query(
    `SELECT cr.report_id, cr.user_id, cr.problem_id, cr.test_case_id,
            cr.context, cr.category, cr.message, cr.status, cr.admin_notes,
            cr.created_at, cr.updated_at,
            u.username, u.email,
            p.title AS problem_title,
            p.concept_id,
            c.name AS concept_name,
            tc.input_data,
            tc.expected_output
     FROM content_reports cr
     JOIN users u ON u.user_id = cr.user_id
     LEFT JOIN problems p ON p.problem_id = cr.problem_id
     LEFT JOIN concepts c ON c.concept_id = p.concept_id
     LEFT JOIN test_cases tc ON tc.test_case_id = cr.test_case_id
     ${whereClause}
     ORDER BY ${orderClause}
     LIMIT ? OFFSET ?`,
    [...params, paging.limit + 1, paging.offset],
  );

  const [summaryRows] = await db.query(
    `SELECT status, COUNT(*) AS count
     FROM content_reports
     GROUP BY status`,
  );

  const visibleRows = rows.slice(0, paging.limit);
  const summary = {
    open: 0,
    reviewing: 0,
    resolved: 0,
    dismissed: 0,
    total: 0,
  };
  summaryRows.forEach((row) => {
    summary[row.status] = toNumber(row.count);
    summary.total += toNumber(row.count);
  });

  return {
    reports: visibleRows.map(mapReport),
    summary,
    meta: {
      limit: paging.limit,
      offset: paging.offset,
      count: visibleRows.length,
      hasMore: rows.length > paging.limit,
    },
  };
};

const updateReportStatus = async ({
  reportId,
  status,
  adminNotes = null,
}) => {
  const nextStatus = normalizeStatus(status);
  if (!nextStatus) {
    throw new AppError("A valid report status is required.", 400, "INVALID_REPORT_STATUS");
  }

  const cleanNotes =
    typeof adminNotes === "string" && adminNotes.trim()
      ? adminNotes.trim().slice(0, 2000)
      : null;

  const [result] = await db.query(
    `UPDATE content_reports
     SET status = ?, admin_notes = ?, updated_at = NOW()
     WHERE report_id = ?`,
    [nextStatus, cleanNotes, reportId],
  );

  if (result.affectedRows === 0) {
    throw new AppError("Report not found.", 404, "REPORT_NOT_FOUND");
  }

  const [rows] = await db.query(
    `SELECT cr.report_id, cr.user_id, cr.problem_id, cr.test_case_id,
            cr.context, cr.category, cr.message, cr.status, cr.admin_notes,
            cr.created_at, cr.updated_at,
            u.username, u.email,
            p.title AS problem_title,
            p.concept_id,
            c.name AS concept_name,
            tc.input_data,
            tc.expected_output
     FROM content_reports cr
     JOIN users u ON u.user_id = cr.user_id
     LEFT JOIN problems p ON p.problem_id = cr.problem_id
     LEFT JOIN concepts c ON c.concept_id = p.concept_id
     LEFT JOIN test_cases tc ON tc.test_case_id = cr.test_case_id
     WHERE cr.report_id = ?`,
    [reportId],
  );

  return mapReport(rows[0]);
};

module.exports = {
  listReports,
  updateReportStatus,
};
