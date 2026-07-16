#!/usr/bin/env node

const mysql = require("mysql2/promise");
const config = require("../config/env");

const sample = {
  userId: Number(process.env.EXPLAIN_USER_ID || 1),
  conceptId: Number(process.env.EXPLAIN_CONCEPT_ID || 1),
  problemId: Number(process.env.EXPLAIN_PROBLEM_ID || 1),
  search: `%${process.env.EXPLAIN_SEARCH || "a"}%`,
  limit: Number(process.env.EXPLAIN_LIMIT || 25),
  offset: Number(process.env.EXPLAIN_OFFSET || 0),
};

const queries = [
  {
    name: "dashboard.summary.practice_stats",
    sql: `SELECT
            COUNT(DISTINCT CASE WHEN upp.status = 'solved' THEN upp.problem_id END) AS solved,
            COUNT(DISTINCT CASE WHEN upp.status IN ('attempted', 'solved', 'skipped') THEN upp.problem_id END) AS total_engaged,
            COUNT(DISTINCT CASE WHEN upp.status = 'skipped' THEN upp.problem_id END) AS skipped
          FROM user_practice_progress upp
          WHERE upp.user_id = ?`,
    params: [sample.userId],
  },
  {
    name: "admin.users.page_search",
    sql: `SELECT u.user_id, u.username, u.email, u.is_admin, u.admin_role, u.created_at,
                 u.disabled_at, COALESCE(us.total_matches, 0) AS total_matches
          FROM users u
          LEFT JOIN user_stats us ON u.user_id = us.user_id
          WHERE (u.username LIKE ? OR u.email LIKE ?)
          ORDER BY u.created_at DESC
          LIMIT ? OFFSET ?`,
    params: [sample.search, sample.search, sample.limit + 1, sample.offset],
  },
  {
    name: "admin.problems.page_search",
    sql: `SELECT p.problem_id, p.title, p.difficulty, p.problem_type, p.created_at, c.name AS concept_name
          FROM problems p
          JOIN concepts c ON p.concept_id = c.concept_id
          WHERE p.archived_at IS NULL
            AND (p.title LIKE ? OR p.description LIKE ? OR c.name LIKE ?)
          ORDER BY p.created_at DESC
          LIMIT ? OFFSET ?`,
    params: [sample.search, sample.search, sample.search, sample.limit + 1, sample.offset],
  },
  {
    name: "admin.sessions.page",
    sql: `SELECT s.session_id, s.status, s.winner_id, s.created_at,
                 p1.username AS player1_name, p2.username AS player2_name,
                 c.name AS concept_name
          FROM sessions s
          JOIN users p1 ON s.player1_id = p1.user_id
          JOIN users p2 ON s.player2_id = p2.user_id
          LEFT JOIN concepts c ON s.selected_concept_id = c.concept_id
          WHERE s.status = 'active'
          ORDER BY s.created_at DESC
          LIMIT ? OFFSET ?`,
    params: [sample.limit + 1, sample.offset],
  },
  {
    name: "dashboard.active_match",
    sql: `SELECT s.session_id, s.status, s.player1_id, s.player2_id, s.created_at
          FROM sessions s
          WHERE s.status = 'active'
            AND (s.player1_id = ? OR s.player2_id = ?)
          LIMIT 1`,
    params: [sample.userId, sample.userId],
  },
  {
    name: "admin.content_reports.status_category",
    sql: `SELECT cr.report_id, cr.status, cr.category, cr.created_at
          FROM content_reports cr
          WHERE cr.status = 'open'
            AND cr.category = 'test_case'
          ORDER BY cr.created_at DESC,
                   cr.report_id DESC
          LIMIT ? OFFSET ?`,
    params: [sample.limit + 1, sample.offset],
  },
  {
    name: "admin.audit_logs.recent",
    sql: `SELECT audit_id, admin_user_id, action, category, severity, status, created_at
          FROM admin_audit_logs
          ORDER BY created_at DESC, audit_id DESC
          LIMIT ? OFFSET ?`,
    params: [sample.limit + 1, sample.offset],
  },
  {
    name: "notifications.unread_count",
    sql: `SELECT COUNT(*) AS unread
          FROM notifications
          WHERE user_id = ? AND read_at IS NULL`,
    params: [sample.userId],
  },
  {
    name: "practice.learning_path.progress",
    sql: `SELECT c.concept_id,
                 COALESCE(ucp.problems_attempted, 0) AS problems_attempted,
                 COALESCE(ucp.problems_solved, 0) AS problems_solved
          FROM concepts c
          LEFT JOIN user_concept_progress ucp
                 ON ucp.concept_id = c.concept_id AND ucp.user_id = ?
          WHERE c.practice_problem_count > 0 AND c.is_published = TRUE`,
    params: [sample.userId],
  },
  {
    name: "practice.problem_detail.progress",
    sql: `SELECT status, attempts, solved_at, time_spent_seconds
          FROM user_practice_progress
          WHERE user_id = ? AND problem_id = ?`,
    params: [sample.userId, sample.problemId],
  },
  {
    name: "practice.problems.by_concept",
    sql: `SELECT p.problem_id, p.title, p.difficulty, p.practice_type, p.order_num
          FROM problems p
          WHERE p.concept_id = ? AND p.problem_type = 'practice' AND p.archived_at IS NULL
          ORDER BY FIELD(p.practice_type, 'guided', 'practice'), p.order_num ASC`,
    params: [sample.conceptId],
  },
];

async function explainQuery({ name, sql, params }) {
  const [rows] = await connection.query(`EXPLAIN ${sql}`, params);
  console.log(`\n## ${name}`);
  console.table(
    rows.map((row) => ({
      table: row.table,
      type: row.type,
      possible_keys: row.possible_keys,
      key: row.key,
      rows: row.rows,
      Extra: row.Extra,
    })),
  );
}

async function main() {
  connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    charset: "utf8mb4",
      ssl: config.db.ssl.enabled
        ? {
            rejectUnauthorized: config.db.ssl.rejectUnauthorized,
            ...(config.db.ssl.ca ? { ca: config.db.ssl.ca } : {}),
          }
        : undefined,
  });

  console.log("Phase 2 EXPLAIN review");
  console.log({
    userId: sample.userId,
    conceptId: sample.conceptId,
    problemId: sample.problemId,
    limit: sample.limit,
  });

  for (const query of queries) {
    await explainQuery(query);
  }
}

let connection;

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await connection?.end();
  });
