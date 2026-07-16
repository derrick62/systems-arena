const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const config = require("../config/env");

const schemaPath = path.resolve(
  __dirname,
  "../config/db_versions/working_version/livecode v6.sql",
);
const seedPath = path.resolve(
  __dirname,
  "../config/db_versions/working_version/seed v7.sql",
);
const testDb = process.env.CURRICULUM_AUDIT_DB || "live_code_v7_audit";

const quoteIdentifier = (value) => `\`${String(value).replace(/`/g, "``")}\``;

const assertSafeAuditDatabase = () => {
  if (!/(?:test|audit)/i.test(testDb)) {
    throw new Error(
      `Curriculum audit database "${testDb}" is unsafe. Its name must contain "test" or "audit".`,
    );
  }
  if (testDb.toLowerCase() === String(config.db.database).toLowerCase()) {
    throw new Error(
      `Curriculum audit database must differ from configured application database "${config.db.database}".`,
    );
  }
};

const forTestDb = (sql) =>
  sql
    .replace(
      /CREATE DATABASE IF NOT EXISTS live_code;/g,
      `CREATE DATABASE IF NOT EXISTS ${quoteIdentifier(testDb)};`,
    )
    .replace(/USE live_code;/g, `USE ${quoteIdentifier(testDb)};`);

const loadAuditDatabase = async () => {
  assertSafeAuditDatabase();
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
  });

  try {
    await conn.query(
      `DROP DATABASE IF EXISTS ${quoteIdentifier(testDb)};
       CREATE DATABASE ${quoteIdentifier(testDb)};
       USE ${quoteIdentifier(testDb)};`,
    );
    await conn.query(forTestDb(fs.readFileSync(schemaPath, "utf8")));
    await conn.query(forTestDb(fs.readFileSync(seedPath, "utf8")));
    return conn;
  } catch (error) {
    try {
      await conn.query(`DROP DATABASE IF EXISTS ${quoteIdentifier(testDb)}`);
    } finally {
      await conn.end();
    }
    throw error;
  }
};

const collectFindings = async (conn) => {
  const findings = [];

  const [[counts]] = await conn.query(`
    SELECT
      (SELECT COUNT(*) FROM curriculum_levels) AS levels,
      (SELECT COUNT(*) FROM concepts) AS concepts,
      (SELECT COUNT(*) FROM problems) AS problems,
      (SELECT COUNT(*) FROM problems WHERE problem_type = 'practice') AS practiceProblems,
      (SELECT COUNT(*) FROM problems WHERE problem_type = 'competitive') AS competitiveProblems,
      (SELECT COUNT(*) FROM test_cases) AS testCases,
      (SELECT COUNT(*) FROM problems WHERE practice_type = 'guided') AS guidedProblems
  `);

  const [concepts] = await conn.query(`
    SELECT c.concept_id, c.name, c.practice_problem_count, c.competitive_problem_count,
           SUM(p.problem_type = 'practice') AS practice_count,
           SUM(p.problem_type = 'competitive') AS competitive_count,
           SUM(p.practice_type = 'guided') AS guided_count
    FROM concepts c
    LEFT JOIN problems p ON p.concept_id = c.concept_id
    GROUP BY c.concept_id, c.name, c.practice_problem_count, c.competitive_problem_count,
             c.order_num
    ORDER BY c.order_num, c.concept_id
  `);

  for (const concept of concepts) {
    if (Number(concept.practice_count) !== Number(concept.practice_problem_count)) {
      findings.push({
        scope: "concept",
        id: concept.concept_id,
        issue: "practice_count_mismatch",
        expected: Number(concept.practice_problem_count),
        actual: Number(concept.practice_count),
      });
    }
    if (Number(concept.competitive_count) !== Number(concept.competitive_problem_count)) {
      findings.push({
        scope: "concept",
        id: concept.concept_id,
        issue: "competitive_count_mismatch",
        expected: Number(concept.competitive_problem_count),
        actual: Number(concept.competitive_count),
      });
    }
    if (Number(concept.guided_count) < 2) {
      findings.push({
        scope: "concept",
        id: concept.concept_id,
        issue: "guided_problem_coverage_too_low",
        actual: Number(concept.guided_count),
      });
    }
  }

  const [problems] = await conn.query(`
    SELECT p.*, c.name AS concept_name,
           COALESCE(tc.test_count, 0) AS test_count,
           COALESCE(tc.visible_count, 0) AS visible_count,
           COALESCE(tc.secret_count, 0) AS secret_count,
           COALESCE(tags.tag_count, 0) AS tag_count
    FROM problems p
    JOIN concepts c ON c.concept_id = p.concept_id
    LEFT JOIN (
      SELECT problem_id,
             COUNT(*) AS test_count,
             SUM(CASE WHEN is_secret = 0 THEN 1 ELSE 0 END) AS visible_count,
             SUM(CASE WHEN is_secret = 1 THEN 1 ELSE 0 END) AS secret_count
      FROM test_cases
      GROUP BY problem_id
    ) tc ON tc.problem_id = p.problem_id
    LEFT JOIN (
      SELECT problem_id, COUNT(*) AS tag_count
      FROM problem_tags
      GROUP BY problem_id
    ) tags ON tags.problem_id = p.problem_id
    ORDER BY p.problem_id
  `);

  for (const problem of problems) {
    const prompt = `${problem.title || ""} ${problem.description || ""}`.toLowerCase();
    if (!problem.description?.trim()) findings.push({ scope: "problem", id: problem.problem_id, issue: "missing_description" });
    if (!problem.hint?.trim()) findings.push({ scope: "problem", id: problem.problem_id, issue: "missing_hint" });
    if (!problem.explanation?.trim()) findings.push({ scope: "problem", id: problem.problem_id, issue: "missing_explanation" });
    if (!problem.learning_goal?.trim()) findings.push({ scope: "problem", id: problem.problem_id, issue: "missing_learning_goal" });
    if (Number(problem.test_count) < 5) findings.push({ scope: "problem", id: problem.problem_id, issue: "too_few_test_cases", actual: Number(problem.test_count) });
    if (Number(problem.visible_count) < 1) findings.push({ scope: "problem", id: problem.problem_id, issue: "missing_visible_test" });
    if (Number(problem.secret_count) < 1) findings.push({ scope: "problem", id: problem.problem_id, issue: "missing_secret_test" });
    if (Number(problem.tag_count) < 1) findings.push({ scope: "problem", id: problem.problem_id, issue: "missing_tags" });
    const describesProgramTask =
      /\bwrite a (c\+\+ )?program\b/.test(prompt) ||
      (problem.practice_type === "guided" && /\bcomplete\b.*\b(code|program)\b/.test(prompt));
    if (!describesProgramTask) {
      findings.push({ scope: "problem", id: problem.problem_id, issue: "prompt_not_descriptive_program_task" });
    }
    if (!/\bstdin\b/.test(prompt)) findings.push({ scope: "problem", id: problem.problem_id, issue: "prompt_missing_stdin" });
    if (!/\bstdout\b/.test(prompt)) findings.push({ scope: "problem", id: problem.problem_id, issue: "prompt_missing_stdout" });
    if (problem.practice_type === "guided") {
      if (!problem.guided_template?.includes("___")) {
        findings.push({ scope: "problem", id: problem.problem_id, issue: "guided_template_missing_blank" });
      }
    }
  }

  const [duplicates] = await conn.query(`
    SELECT concept_id, problem_type, normalized_title, COUNT(*) AS count
    FROM problems
    GROUP BY concept_id, problem_type, normalized_title
    HAVING count > 1
  `);

  for (const duplicate of duplicates) {
    findings.push({
      scope: "problem",
      id: duplicate.normalized_title,
      issue: "duplicate_title_within_concept_type",
      concept_id: duplicate.concept_id,
      problem_type: duplicate.problem_type,
      count: Number(duplicate.count),
    });
  }

  const [crossTypeDuplicates] = await conn.query(`
    SELECT concept_id, normalized_title, COUNT(DISTINCT problem_type) AS type_count
    FROM problems
    GROUP BY concept_id, normalized_title
    HAVING type_count > 1
  `);

  for (const duplicate of crossTypeDuplicates) {
    findings.push({
      scope: "problem",
      id: duplicate.normalized_title,
      issue: "practice_competitive_title_overlap",
      concept_id: duplicate.concept_id,
    });
  }

  const [switchRows] = await conn.query(`
    SELECT COUNT(*) AS count
    FROM concepts c
    LEFT JOIN problems p ON p.concept_id = c.concept_id
    LEFT JOIN problem_tags pt ON pt.problem_id = p.problem_id
    LEFT JOIN tags t ON t.tag_id = pt.tag_id
    WHERE c.name LIKE '%Switch%'
       OR c.description LIKE '%switch%'
       OR c.learning_objectives LIKE '%switch%'
       OR p.description LIKE '%switch%'
       OR t.name = 'switch'
  `);

  if (Number(switchRows[0]?.count || 0) < 1) {
    findings.push({ scope: "concept", id: "decision-making", issue: "switch_not_explicitly_covered" });
  }

  const [settings] = await conn.query(`
    SELECT setting_key, setting_value
    FROM game_settings
    WHERE setting_key IN (
      'practice_selection_mode',
      'arena_selection_mode',
      'arena_difficulty_sequence',
      'arena_same_problem_for_players',
      'arena_avoid_recent_repeats'
    )
  `);
  const settingMap = new Map(settings.map((row) => [row.setting_key, row.setting_value]));
  for (const key of [
    "practice_selection_mode",
    "arena_selection_mode",
    "arena_difficulty_sequence",
    "arena_same_problem_for_players",
    "arena_avoid_recent_repeats",
  ]) {
    if (!settingMap.has(key)) findings.push({ scope: "settings", id: key, issue: "missing_curriculum_runtime_setting" });
  }

  return { counts, concepts, findings };
};

async function main() {
  const conn = await loadAuditDatabase();

  try {
    const { counts, concepts, findings } = await collectFindings(conn);
    const summary = {
      database: testDb,
      ...counts,
      conceptCoverage: concepts.map((concept) => ({
        concept_id: concept.concept_id,
        name: concept.name,
        practice: Number(concept.practice_count),
        competitive: Number(concept.competitive_count),
        guided: Number(concept.guided_count),
      })),
      findings: findings.slice(0, 30),
      findingCount: findings.length,
    };

    console.log(JSON.stringify(summary, null, 2));
    if (findings.length > 0) process.exitCode = 1;
  } finally {
    await conn.query(`DROP DATABASE IF EXISTS ${quoteIdentifier(testDb)}`);
    await conn.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
