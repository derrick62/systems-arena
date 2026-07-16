/**
 * contentController.js
 * --------------------
 * Admin content management for concepts, problems, test cases, tags,
 * reports, problem readiness, archive/restore, and bulk import.
 */

const db = require("../../config/database");
const problemExecutionCache = require("../../services/problemExecutionCache");
const referenceDataCache = require("../../services/referenceDataCache");
const logger = require("../../config/logger");
const {
  normalizeInputData,
  normalizeExpectedOutput,
} = require("../../utils/testCaseUtils");
const { assertPermission, recordAudit } = require("./adminControllerUtils");
const { AppError } = require("../../middleware/errorHandler");
const {
  collectImportQualityWarnings,
  defaultQualityForDifficulty,
  duplicateProblemError,
  isProblemIdentityDuplicateError,
  normalizeProblemTitle,
  normalizeTags,
  pagingMeta,
  parsePaging,
  parsePositiveInt,
  resolveCurriculumMetadata,
  resolveProblemFormat,
  slugifyTag,
  validateProblemFormat,
} = require("./contentControllerUtils");

const invalidateCurriculumCaches = () => {
  referenceDataCache.invalidate(
    "admin:concepts",
    "admin:levels",
    "lobby:conceptsWithCount",
    "practice:learningPath:published",
  );
};

const invalidateProblemMetadataCaches = () => {
  referenceDataCache.invalidate(
    "admin:concepts",
    "admin:tags",
    "lobby:conceptsWithCount",
    "practice:learningPath:published",
  );
};

const assertProblemTitleAvailable = async ({
  title,
  conceptId,
  problemType = "competitive",
  excludeProblemId = null,
}) => {
  const normalizedTitle = normalizeProblemTitle(title);
  let sql = `
    SELECT problem_id
    FROM problems
    WHERE concept_id = ?
      AND problem_type = ?
      AND LOWER(TRIM(title)) = ?
  `;
  const params = [conceptId, problemType, normalizedTitle];

  if (excludeProblemId) {
    sql += " AND problem_id <> ?";
    params.push(excludeProblemId);
  }

  sql += " LIMIT 1";

  const [duplicates] = await db.query(sql, params);
  if (duplicates.length > 0) {
    throw duplicateProblemError();
  }
};

const getOwnerCount = async () => {
  const [rows] = await db.query(
    "SELECT COUNT(*) AS count FROM users WHERE admin_role = 'owner'",
  );
  return Number(rows[0]?.count || 0);
};

const getProblemReadinessRows = async (problemIds = []) => {
  if (problemIds.length === 0) return [];

  const placeholders = problemIds.map(() => "?").join(",");
  const [rows] = await db.query(
    `SELECT p.problem_id, p.title, p.problem_type, p.problem_format,
            p.function_signature, p.hint, p.explanation, p.learning_goal,
            COALESCE(test_counts.visible_tests, 0) AS visible_tests,
            COALESCE(test_counts.secret_tests, 0) AS secret_tests,
            COALESCE(tag_counts.tag_count, 0) AS tag_count
     FROM problems p
     LEFT JOIN (
       SELECT problem_id,
              SUM(CASE WHEN is_secret = 0 THEN 1 ELSE 0 END) AS visible_tests,
              SUM(CASE WHEN is_secret = 1 THEN 1 ELSE 0 END) AS secret_tests
       FROM test_cases
       GROUP BY problem_id
     ) test_counts ON p.problem_id = test_counts.problem_id
     LEFT JOIN (
       SELECT problem_id, COUNT(*) AS tag_count
       FROM problem_tags
       GROUP BY problem_id
     ) tag_counts ON p.problem_id = tag_counts.problem_id
     WHERE p.problem_id IN (${placeholders})`,
    problemIds,
  );

  return rows;
};

const buildProblemReadiness = (row) => {
  const blockers = [];
  const warnings = [];

  if (!row.title) blockers.push("Missing title");
  if (!row.visible_tests) blockers.push("Missing visible test case");
  if (!row.secret_tests) blockers.push("Missing secret test case");
  if (row.problem_format === "function" && !row.function_signature) {
    blockers.push("Function problem missing function signature");
  }
  if (!row.tag_count) warnings.push("Missing tags");
  if (!row.hint) warnings.push("Missing hint");
  if (!row.explanation) warnings.push("Missing explanation");
  if (!row.learning_goal) warnings.push("Missing learning goal");

  return {
    problemId: row.problem_id,
    title: row.title,
    ready: blockers.length === 0,
    blockers,
    warnings,
  };
};

const validateConceptPublishReadiness = async (conceptId) => {
  const [problems] = await db.query(
    `SELECT problem_id
     FROM problems
     WHERE concept_id = ?`,
    [conceptId],
  );

  if (problems.length === 0) {
    throw new AppError(
      "Concept cannot be published without problems",
      400,
      "CONTENT_NOT_READY",
    );
  }

  const readinessRows = await getProblemReadinessRows(
    problems.map((problem) => problem.problem_id),
  );
  const readiness = readinessRows.map(buildProblemReadiness);
  const blockers = readiness.filter((item) => !item.ready);

  if (blockers.length > 0) {
    throw new AppError(
      "Concept cannot be published until all problems have visible tests, secret tests, and valid execution metadata",
      400,
      "CONTENT_NOT_READY",
      { readiness },
    );
  }

  return readiness;
};

const syncProblemTags = async (problemId, tags = []) => {
  const normalizedTags = normalizeTags(tags);

  await db.query("DELETE FROM problem_tags WHERE problem_id = ?", [problemId]);

  for (let i = 0; i < normalizedTags.length; i++) {
    const name = normalizedTags[i];
    const slug = slugifyTag(name);

    await db.query(
      `INSERT INTO tags (name, slug, category)
       VALUES (?, ?, 'skill')
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      [name, slug],
    );

    const [tagRows] = await db.query(
      "SELECT tag_id FROM tags WHERE slug = ?",
      [slug],
    );

    if (tagRows.length > 0) {
      await db.query(
        `INSERT INTO problem_tags (problem_id, tag_id, is_primary)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE is_primary = VALUES(is_primary)`,
        [problemId, tagRows[0].tag_id, i === 0],
      );
    }
  }
};

// ==============================
// Concepts CRUD
// ==============================

/**
 * GET /api/admin/concepts
 * List all concepts.
 */
const getConcepts = async (req, res, next) => {
  try {
    const concepts = await referenceDataCache.getOrSet("admin:concepts", async () => {
      const [rows] = await db.query(
      `SELECT c.concept_id, c.level_id, c.name, c.slug, c.description,
              c.order_num, c.learning_objectives, c.practice_problem_count,
              c.competitive_problem_count, c.readiness_threshold_percent,
              c.readiness_summary, c.is_published, c.created_at, c.updated_at,
              COUNT(p.problem_id) AS problem_count
       FROM concepts c
       LEFT JOIN problems p ON c.concept_id = p.concept_id
       GROUP BY c.concept_id, c.level_id, c.name, c.slug, c.description,
                c.order_num, c.learning_objectives, c.practice_problem_count,
                c.competitive_problem_count, c.readiness_threshold_percent,
                c.readiness_summary, c.is_published, c.created_at, c.updated_at
       ORDER BY c.name ASC`,
      );
      return rows;
    });
    return res.json({ success: true, data: concepts });
  } catch (error) {
    console.error("Get concepts error:", error);
    return next(
      new AppError("Failed to fetch concepts", 500, "CONCEPTS_FAILED"),
    );
  }
};

/**
 * POST /api/admin/concepts
 * Create a new concept.
 */
const createConcept = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const {
      name,
      description,
      level_id,
      slug,
      order_num,
      learning_objectives,
    } = req.body;

    if (!name || !name.trim()) {
      throw new AppError("Concept name is required", 400, "VALIDATION_ERROR");
    }

    const [result] = await db.query(
      "INSERT INTO concepts (name, description, level_id, slug, order_num, learning_objectives) VALUES (?, ?, ?, ?, ?, ?)",
      [
        name.trim(),
        description || null,
        level_id || null,
        slug || null,
        order_num || 0,
        learning_objectives || null,
      ],
    );

    console.log(`✅ Concept created: ${name} (ID: ${result.insertId})`);
    invalidateCurriculumCaches();
    await recordAudit(req, {
      action: "concept.create",
      entityType: "concept",
      entityId: result.insertId,
      summary: `Created concept "${name.trim()}"`,
      metadata: { name: name.trim(), level_id: level_id || null },
    });

    return res.status(201).json({
      success: true,
      message: "Concept created successfully",
      data: { concept_id: result.insertId, name: name.trim(), description },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    if (error.code === "ER_DUP_ENTRY") {
      return next(
        new AppError(
          "A concept with this name or slug already exists",
          409,
          "DUPLICATE",
        ),
      );
    }
    return next(
      new AppError("Failed to create concept", 500, "CONCEPT_CREATE_FAILED"),
    );
  }
};

/**
 * PUT /api/admin/concepts/:id
 * Update an existing concept.
 */
const updateConcept = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const { id } = req.params;
    const {
      name,
      description,
      level_id,
      slug,
      order_num,
      learning_objectives,
      is_published,
    } = req.body;

    if (!name || !name.trim()) {
      throw new AppError("Concept name is required", 400, "VALIDATION_ERROR");
    }

    const resolvedPublished =
      is_published !== undefined ? Boolean(is_published) : true;
    if (is_published !== undefined && resolvedPublished) {
      await validateConceptPublishReadiness(id);
    }

    const [result] = await db.query(
      "UPDATE concepts SET name = ?, description = ?, level_id = ?, slug = ?, order_num = ?, learning_objectives = ?, is_published = ? WHERE concept_id = ?",
      [
        name.trim(),
        description || null,
        level_id || null,
        slug || null,
        order_num || 0,
        learning_objectives || null,
        resolvedPublished,
        id,
      ],
    );

    if (result.affectedRows === 0) {
      throw new AppError("Concept not found", 404, "NOT_FOUND");
    }

    console.log(`✅ Concept ${id} updated: ${name}`);
    invalidateCurriculumCaches();
    await recordAudit(req, {
      action:
        is_published !== undefined && resolvedPublished
          ? "concept.publish_or_update"
          : "concept.update",
      entityType: "concept",
      entityId: id,
      summary: `Updated concept "${name.trim()}"`,
      metadata: { name: name.trim(), is_published: resolvedPublished },
    });

    return res.json({ success: true, message: "Concept updated successfully" });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to update concept", 500, "CONCEPT_UPDATE_FAILED"),
    );
  }
};

/**
 * DELETE /api/admin/concepts/:id
 * Delete a concept. Only works if no problems are linked.
 */
const deleteConcept = async (req, res, next) => {
  try {
    assertPermission(req, "delete_content");
    const { id } = req.params;

    // Check for linked problems
    const [problems] = await db.query(
      "SELECT COUNT(*) as count FROM problems WHERE concept_id = ?",
      [id],
    );

    if (problems[0].count > 0) {
      throw new AppError(
        `Cannot delete concept: ${problems[0].count} problem(s) are linked to it. Delete those first.`,
        400,
        "HAS_LINKED_PROBLEMS",
      );
    }

    const [result] = await db.query(
      "DELETE FROM concepts WHERE concept_id = ?",
      [id],
    );

    if (result.affectedRows === 0) {
      throw new AppError("Concept not found", 404, "NOT_FOUND");
    }

    console.log(`🗑️  Concept ${id} deleted`);
    invalidateCurriculumCaches();
    await recordAudit(req, {
      action: "concept.delete",
      entityType: "concept",
      entityId: id,
      summary: `Deleted concept ${id}`,
      metadata: { linkedProblems: problems[0].count },
    });

    return res.json({
      success: true,
      message: "Concept deleted successfully",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to delete concept", 500, "CONCEPT_DELETE_FAILED"),
    );
  }
};

// ==============================
// Problems CRUD
// ==============================

/**
 * GET /api/admin/problems
 * List all problems with concept names.
 *
 * Phase 1 change: ordered by p.created_at DESC so newly imported or created
 * problems appear at the top of the list rather than buried alphabetically.
 */
const getProblems = async (req, res, next) => {
  try {
    const paging = parsePaging(req.query);
    const filters = [];
    const params = [];

    filters.push("p.archived_at IS NULL");

    if (req.query.concept && req.query.concept !== "all") {
      filters.push("p.concept_id = ?");
      params.push(req.query.concept);
    }
    if (req.query.difficulty && req.query.difficulty !== "all") {
      filters.push("p.difficulty = ?");
      params.push(req.query.difficulty);
    }
    if (req.query.problemType && req.query.problemType !== "all") {
      filters.push("p.problem_type = ?");
      params.push(req.query.problemType);
    }
    if (String(req.query.search || "").trim()) {
      const search = `%${String(req.query.search).trim()}%`;
      filters.push(`(
        p.title LIKE ?
        OR p.description LIKE ?
        OR c.name LIKE ?
        OR p.difficulty LIKE ?
        OR p.problem_type LIKE ?
        OR COALESCE(tags.tag_names, '') LIKE ?
      )`);
      params.push(search, search, search, search, search, search);
    }

    const health = req.query.health;
    let healthClause = "";
    if (health === "missing-tests") healthClause = "HAVING visible_test_count = 0";
    if (health === "missing-secret") healthClause = "HAVING secret_test_count = 0";
    if (health === "judge-blockers") {
      healthClause = "HAVING visible_test_count = 0 OR secret_test_count = 0";
    }
    if (health === "missing-tags") healthClause = "HAVING tag_names = ''";
    if (health === "missing-hint") healthClause = "HAVING COALESCE(p.hint, '') = ''";
    if (health === "missing-explanation") {
      healthClause = "HAVING COALESCE(p.explanation, '') = ''";
    }

    const [problems] = await db.query(
      `SELECT p.*, c.name as concept_name,
                    COALESCE(test_counts.test_case_count, 0) as test_case_count,
                    COALESCE(test_counts.secret_test_count, 0) as secret_test_count,
                    COALESCE(test_counts.visible_test_count, 0) as visible_test_count,
                    COALESCE(tags.tag_names, '') AS tag_names
             FROM problems p
             JOIN concepts c ON p.concept_id = c.concept_id
             LEFT JOIN (
               SELECT problem_id,
                      COUNT(*) AS test_case_count,
                      SUM(CASE WHEN is_secret = 1 THEN 1 ELSE 0 END) AS secret_test_count,
                      SUM(CASE WHEN is_secret = 0 THEN 1 ELSE 0 END) AS visible_test_count
               FROM test_cases
               GROUP BY problem_id
             ) test_counts ON p.problem_id = test_counts.problem_id
             LEFT JOIN (
               SELECT pt.problem_id, GROUP_CONCAT(t.name ORDER BY pt.is_primary DESC, t.name SEPARATOR ', ') AS tag_names
               FROM problem_tags pt
               JOIN tags t ON pt.tag_id = t.tag_id
               GROUP BY pt.problem_id
             ) tags ON p.problem_id = tags.problem_id
             WHERE ${filters.join(" AND ")}
             ${healthClause}
             ORDER BY p.created_at DESC
             LIMIT ? OFFSET ?`,
      [...params, paging.limit + 1, paging.offset],
    );
    return res.json({
      success: true,
      data: problems.slice(0, paging.limit),
      meta: pagingMeta({ ...paging, rowCount: problems.length }),
    });
  } catch (error) {
    console.error("Get problems error:", error);
    return next(
      new AppError("Failed to fetch problems", 500, "PROBLEMS_FAILED"),
    );
  }
};

/**
 * GET /api/admin/problems/archived
 * List soft-archived problems that can be restored by admins.
 */
const getArchivedProblems = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");

    const [problems] = await db.query(
      `SELECT p.*, c.name as concept_name,
                    u.username as archived_by_username,
                    COALESCE(test_counts.test_case_count, 0) as test_case_count,
                    COALESCE(test_counts.secret_test_count, 0) as secret_test_count,
                    COALESCE(test_counts.visible_test_count, 0) as visible_test_count,
                    COALESCE(tags.tag_names, '') AS tag_names
             FROM problems p
             JOIN concepts c ON p.concept_id = c.concept_id
             LEFT JOIN users u ON p.archived_by = u.user_id
             LEFT JOIN (
               SELECT problem_id,
                      COUNT(*) AS test_case_count,
                      SUM(CASE WHEN is_secret = 1 THEN 1 ELSE 0 END) AS secret_test_count,
                      SUM(CASE WHEN is_secret = 0 THEN 1 ELSE 0 END) AS visible_test_count
               FROM test_cases
               GROUP BY problem_id
             ) test_counts ON p.problem_id = test_counts.problem_id
             LEFT JOIN (
               SELECT pt.problem_id, GROUP_CONCAT(t.name ORDER BY pt.is_primary DESC, t.name SEPARATOR ', ') AS tag_names
               FROM problem_tags pt
               JOIN tags t ON pt.tag_id = t.tag_id
               GROUP BY pt.problem_id
             ) tags ON p.problem_id = tags.problem_id
             WHERE p.archived_at IS NOT NULL
             ORDER BY p.archived_at DESC`,
    );

    return res.json({ success: true, data: problems });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to fetch archived problems", 500, "ARCHIVED_PROBLEMS_FAILED"),
    );
  }
};

/**
 * GET /api/admin/problems/:id/readiness
 * Returns publish-readiness blockers and warnings for one problem.
 */
const getProblemReadiness = async (req, res, next) => {
  try {
    const { id } = req.params;
    const rows = await getProblemReadinessRows([id]);

    if (rows.length === 0) {
      throw new AppError("Problem not found", 404, "NOT_FOUND");
    }

    return res.json({
      success: true,
      data: buildProblemReadiness(rows[0]),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to check readiness", 500, "READINESS_FAILED"),
    );
  }
};

/**
 * POST /api/admin/problems
 * Create a new problem with optional test cases.
 */
const createProblem = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const {
      title,
      description,
      difficulty,
      concept_id,
      problem_type,
      practice_type,
      order_num,
      hint,
      explanation,
      function_signature,
      problem_format,
      estimated_time_sec,
      xp_reward,
      points,
      learning_goal,
      pattern_type,
      cognitive_level,
      hint_level,
      is_assessment,
      variant_group,
      tags,
      test_cases,
    } = req.body;

    if (!title || !title.trim())
      throw new AppError("Problem title is required", 400, "VALIDATION_ERROR");
    if (!description || !description.trim())
      throw new AppError(
        "Problem description is required",
        400,
        "VALIDATION_ERROR",
      );
    if (!difficulty || !["Easy", "Medium", "Hard"].includes(difficulty))
      throw new AppError(
        "Difficulty must be Easy, Medium, or Hard",
        400,
        "VALIDATION_ERROR",
      );
    if (!concept_id)
      throw new AppError("Concept is required", 400, "VALIDATION_ERROR");
    validateProblemFormat(problem_format, function_signature);
    const resolvedProblemFormat = resolveProblemFormat(
      problem_format,
      function_signature,
    );
    const qualityDefaults = defaultQualityForDifficulty(difficulty);
    const resolvedEstimatedTime = parsePositiveInt(
      estimated_time_sec,
      qualityDefaults.estimated_time_sec,
    );
    const resolvedXpReward = parsePositiveInt(
      xp_reward,
      qualityDefaults.xp_reward,
    );
    const resolvedPoints = parsePositiveInt(points, qualityDefaults.points);
    const curriculum = resolveCurriculumMetadata({
      learning_goal,
      pattern_type,
      cognitive_level,
      hint_level,
      is_assessment,
      problem_type,
      practice_type,
      difficulty,
    });
    const resolvedProblemType = problem_type || "competitive";

    await assertProblemTitleAvailable({
      title,
      conceptId: concept_id,
      problemType: resolvedProblemType,
    });

    const [result] = await db.query(
      `INSERT INTO problems (
        concept_id, title, description, difficulty, problem_type, practice_type,
        order_num, hint, explanation, function_signature, problem_format,
        estimated_time_sec, xp_reward, points, learning_goal, pattern_type,
        cognitive_level, hint_level, is_assessment, variant_group
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        concept_id,
        title.trim(),
        description.trim(),
        difficulty,
        resolvedProblemType,
        practice_type || "practice",
        order_num || 0,
        hint || null,
        explanation || null,
        function_signature || null,
        resolvedProblemFormat,
        resolvedEstimatedTime,
        resolvedXpReward,
        resolvedPoints,
        curriculum.learning_goal,
        curriculum.pattern_type,
        curriculum.cognitive_level,
        curriculum.hint_level,
        curriculum.is_assessment,
        variant_group?.trim() || null,
      ],
    );

    const problemId = result.insertId;
    await syncProblemTags(problemId, tags);

    if (test_cases && Array.isArray(test_cases) && test_cases.length > 0) {
      for (const tc of test_cases) {
        if (tc.input_data === undefined || tc.expected_output === undefined) {
          throw new AppError(
            "Each test case must include input_data and expected_output",
            400,
            "VALIDATION_ERROR",
          );
        }

        const normalizedInputData = normalizeInputData(
          tc.input_data,
          resolvedProblemFormat,
          function_signature,
        );
        const normalizedExpectedOutput = normalizeExpectedOutput(
          tc.expected_output,
        );

        await db.query(
          "INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES (?, ?, ?, ?)",
          [
            problemId,
            normalizedInputData,
            normalizedExpectedOutput,
            Boolean(tc.is_secret),
          ],
        );
      }
    }

    problemExecutionCache.invalidateProblem(problemId);
    invalidateProblemMetadataCaches();

    console.log(`✅ Problem created: ${title} (ID: ${problemId})`);
    await recordAudit(req, {
      action: "problem.create",
      entityType: "problem",
      entityId: problemId,
      summary: `Created problem "${title.trim()}"`,
      metadata: {
        concept_id,
        problem_type: resolvedProblemType,
        difficulty,
        test_cases: Array.isArray(test_cases) ? test_cases.length : 0,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Problem created successfully",
      data: { problem_id: problemId },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    if (isProblemIdentityDuplicateError(error)) {
      return next(duplicateProblemError());
    }
    return next(
      new AppError("Failed to create problem", 500, "PROBLEM_CREATE_FAILED"),
    );
  }
};

/**
 * PUT /api/admin/problems/:id
 * Update an existing problem.
 */
const updateProblem = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const { id } = req.params;
    const {
      title,
      description,
      difficulty,
      concept_id,
      problem_type,
      practice_type,
      order_num,
      hint,
      explanation,
      function_signature,
      problem_format,
      estimated_time_sec,
      xp_reward,
      points,
      learning_goal,
      pattern_type,
      cognitive_level,
      hint_level,
      is_assessment,
      variant_group,
      tags,
    } = req.body;

    if (!title || !title.trim())
      throw new AppError("Problem title is required", 400, "VALIDATION_ERROR");

    validateProblemFormat(problem_format, function_signature);
    const resolvedProblemFormat = resolveProblemFormat(
      problem_format,
      function_signature,
    );
    const qualityDefaults = defaultQualityForDifficulty(difficulty);
    const resolvedEstimatedTime = parsePositiveInt(
      estimated_time_sec,
      qualityDefaults.estimated_time_sec,
    );
    const resolvedXpReward = parsePositiveInt(
      xp_reward,
      qualityDefaults.xp_reward,
    );
    const resolvedPoints = parsePositiveInt(points, qualityDefaults.points);
    const curriculum = resolveCurriculumMetadata({
      learning_goal,
      pattern_type,
      cognitive_level,
      hint_level,
      is_assessment,
      problem_type,
      practice_type,
      difficulty,
    });
    const resolvedProblemType = problem_type || "competitive";

    await assertProblemTitleAvailable({
      title,
      conceptId: concept_id,
      problemType: resolvedProblemType,
      excludeProblemId: id,
    });

    const [result] = await db.query(
      `UPDATE problems SET title = ?, description = ?, difficulty = ?,
       concept_id = ?, problem_type = ?, practice_type = ?, order_num = ?,
       hint = ?, explanation = ?, function_signature = ?, problem_format = ?,
       estimated_time_sec = ?, xp_reward = ?, points = ?, learning_goal = ?,
       pattern_type = ?, cognitive_level = ?, hint_level = ?, is_assessment = ?,
       variant_group = ? WHERE problem_id = ?`,
      [
        title.trim(),
        description?.trim() || null,
        difficulty,
        concept_id,
        resolvedProblemType,
        practice_type || "practice",
        order_num || 0,
        hint || null,
        explanation || null,
        function_signature || null,
        resolvedProblemFormat,
        resolvedEstimatedTime,
        resolvedXpReward,
        resolvedPoints,
        curriculum.learning_goal,
        curriculum.pattern_type,
        curriculum.cognitive_level,
        curriculum.hint_level,
        curriculum.is_assessment,
        variant_group?.trim() || null,
        id,
      ],
    );

    if (result.affectedRows === 0)
      throw new AppError("Problem not found", 404, "NOT_FOUND");

    await syncProblemTags(id, tags);
    problemExecutionCache.invalidateProblem(id);
    invalidateProblemMetadataCaches();

    console.log(`✅ Problem ${id} updated: ${title}`);
    await recordAudit(req, {
      action: "problem.update",
      entityType: "problem",
      entityId: id,
      summary: `Updated problem "${title.trim()}"`,
      metadata: {
        concept_id,
        problem_type: resolvedProblemType,
        difficulty,
      },
    });

    return res.json({ success: true, message: "Problem updated successfully" });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    if (isProblemIdentityDuplicateError(error)) {
      return next(duplicateProblemError());
    }
    return next(
      new AppError("Failed to update problem", 500, "PROBLEM_UPDATE_FAILED"),
    );
  }
};

/**
 * DELETE /api/admin/problems/:id
 * Archive a problem without deleting historical progress, sessions, or audit context.
 */
const deleteProblem = async (req, res, next) => {
  try {
    assertPermission(req, "delete_content");
    const { id } = req.params;
    const reason =
      typeof req.body?.reason === "string" && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 255)
        : "Archived by an administrator.";

    const [result] = await db.query(
      `UPDATE problems
       SET archived_at = COALESCE(archived_at, NOW()),
           archived_by = COALESCE(archived_by, ?),
           archive_reason = COALESCE(archive_reason, ?)
       WHERE problem_id = ? AND archived_at IS NULL`,
      [req.user.userId, reason, id],
    );

    if (result.affectedRows === 0) {
      throw new AppError("Problem not found or already archived", 404, "NOT_FOUND");
    }

    console.log(`🗄️  Problem ${id} archived`);
    problemExecutionCache.invalidateProblem(id);
    invalidateProblemMetadataCaches();
    await recordAudit(req, {
      action: "problem.archive",
      entityType: "problem",
      entityId: id,
      summary: `Archived problem ${id}`,
      metadata: { reason },
    });

    return res.json({
      success: true,
      message: "Problem archived successfully",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to delete problem", 500, "PROBLEM_DELETE_FAILED"),
    );
  }
};

/**
 * PUT /api/admin/problems/:id/restore
 * Restore a soft-archived problem by clearing archive metadata.
 */
const restoreProblem = async (req, res, next) => {
  try {
    assertPermission(req, "delete_content");
    const { id } = req.params;

    const [existingRows] = await db.query(
      `SELECT problem_id, title, archived_at, archive_reason
       FROM problems
       WHERE problem_id = ?`,
      [id],
    );

    if (existingRows.length === 0) {
      throw new AppError("Problem not found", 404, "NOT_FOUND");
    }

    if (!existingRows[0].archived_at) {
      throw new AppError("Problem is already active", 400, "PROBLEM_ALREADY_ACTIVE");
    }

    await db.query(
      `UPDATE problems
       SET archived_at = NULL,
           archived_by = NULL,
           archive_reason = NULL
       WHERE problem_id = ?`,
      [id],
    );

    problemExecutionCache.invalidateProblem(id);
    invalidateProblemMetadataCaches();

    await recordAudit(req, {
      action: "problem.restore",
      entityType: "problem",
      entityId: id,
      summary: `Restored problem ${id}`,
      metadata: {
        title: existingRows[0].title,
        previous_archive_reason: existingRows[0].archive_reason,
      },
    });

    return res.json({
      success: true,
      message: "Problem restored successfully",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to restore problem", 500, "PROBLEM_RESTORE_FAILED"),
    );
  }
};

const bulkArchiveProblems = async (req, res, next) => {
  try {
    assertPermission(req, "delete_content");

    const ids = Array.isArray(req.body?.problemIds)
      ? [...new Set(req.body.problemIds.map(Number).filter(Boolean))]
      : [];
    const reason =
      typeof req.body?.reason === "string" && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 255)
        : "Batch archived by an administrator.";

    if (ids.length === 0) {
      throw new AppError("At least one problem must be selected", 400, "VALIDATION_ERROR");
    }

    if (ids.length > 100) {
      throw new AppError("Archive at most 100 problems at a time", 400, "VALIDATION_ERROR");
    }

    const placeholders = ids.map(() => "?").join(", ");
    const [result] = await db.query(
      `UPDATE problems
       SET archived_at = COALESCE(archived_at, NOW()),
           archived_by = COALESCE(archived_by, ?),
           archive_reason = COALESCE(archive_reason, ?)
       WHERE archived_at IS NULL AND problem_id IN (${placeholders})`,
      [req.user.userId, reason, ...ids],
    );

    ids.forEach((problemId) => problemExecutionCache.invalidateProblem(problemId));
    invalidateProblemMetadataCaches();

    await recordAudit(req, {
      action: "problem.bulk_archive",
      entityType: "problem",
      entityId: "batch",
      summary: `Archived ${result.affectedRows} problem(s)`,
      metadata: { requested_ids: ids, archived_count: result.affectedRows, reason },
    });

    return res.json({
      success: true,
      message: `Archived ${result.affectedRows} problem(s)`,
      data: { archived: result.affectedRows, requested: ids.length },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to archive problems", 500, "PROBLEM_BULK_ARCHIVE_FAILED"),
    );
  }
};

// ==============================
// Test Cases CRUD
// ==============================

/**
 * GET /api/admin/problems/:problemId/test-cases
 * Get all test cases for a problem.
 */
const getTestCases = async (req, res, next) => {
  try {
    const { problemId } = req.params;

    const [testCases] = await db.query(
      "SELECT * FROM test_cases WHERE problem_id = ? ORDER BY test_case_id ASC",
      [problemId],
    );

    return res.json({ success: true, data: testCases });
  } catch (error) {
    return next(
      new AppError("Failed to fetch test cases", 500, "TEST_CASES_FAILED"),
    );
  }
};

/**
 * POST /api/admin/problems/:problemId/test-cases
 * Add a test case to a problem.
 */
const createTestCase = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const { problemId } = req.params;
    const { input_data, expected_output, is_secret } = req.body;

    if (input_data === undefined || expected_output === undefined) {
      throw new AppError(
        "Input data and expected output are required",
        400,
        "VALIDATION_ERROR",
      );
    }

    const [problems] = await db.query(
      "SELECT function_signature, problem_format FROM problems WHERE problem_id = ?",
      [problemId],
    );
    if (!problems || problems.length === 0) {
      throw new AppError("Problem not found", 404, "NOT_FOUND");
    }

    const problem = problems[0];
    const resolvedProblemFormat = resolveProblemFormat(
      problem.problem_format,
      problem.function_signature,
    );
    const normalizedInputData = normalizeInputData(
      input_data,
      resolvedProblemFormat,
      problem.function_signature,
    );
    const normalizedExpectedOutput = normalizeExpectedOutput(expected_output);

    const [result] = await db.query(
      "INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES (?, ?, ?, ?)",
      [
        problemId,
        normalizedInputData,
        normalizedExpectedOutput,
        Boolean(is_secret),
      ],
    );

    console.log(`✅ Test case added to problem ${problemId}`);
    problemExecutionCache.invalidateProblem(problemId);
    invalidateProblemMetadataCaches();
    await recordAudit(req, {
      action: "test_case.create",
      entityType: "test_case",
      entityId: result.insertId,
      summary: `Added ${is_secret ? "secret" : "visible"} test case to problem ${problemId}`,
      metadata: { problemId, is_secret: Boolean(is_secret) },
    });

    return res.status(201).json({
      success: true,
      message: "Test case added",
      data: { test_case_id: result.insertId },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Failed to create test case",
        500,
        "TEST_CASE_CREATE_FAILED",
      ),
    );
  }
};

/**
 * PUT /api/admin/test-cases/:id
 * Update a test case.
 */
const updateTestCase = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const { id } = req.params;
    const { input_data, expected_output, is_secret } = req.body;

    if (input_data === undefined || expected_output === undefined) {
      throw new AppError(
        "Input data and expected output are required",
        400,
        "VALIDATION_ERROR",
      );
    }

    const [rows] = await db.query(
      "SELECT p.problem_id, p.function_signature, p.problem_format FROM problems p JOIN test_cases tc ON p.problem_id = tc.problem_id WHERE tc.test_case_id = ?",
      [id],
    );
    if (!rows || rows.length === 0) {
      throw new AppError("Test case not found", 404, "NOT_FOUND");
    }

    const problem = rows[0];
    const resolvedProblemFormat = resolveProblemFormat(
      problem.problem_format,
      problem.function_signature,
    );
    const normalizedInputData = normalizeInputData(
      input_data,
      resolvedProblemFormat,
      problem.function_signature,
    );
    const normalizedExpectedOutput = normalizeExpectedOutput(expected_output);

    const [result] = await db.query(
      "UPDATE test_cases SET input_data = ?, expected_output = ?, is_secret = ? WHERE test_case_id = ?",
      [normalizedInputData, normalizedExpectedOutput, Boolean(is_secret), id],
    );

    if (result.affectedRows === 0) {
      throw new AppError("Test case not found", 404, "NOT_FOUND");
    }

    problemExecutionCache.invalidateProblem(problem.problem_id);
    invalidateProblemMetadataCaches();

    await recordAudit(req, {
      action: "test_case.update",
      entityType: "test_case",
      entityId: id,
      summary: `Updated test case ${id}`,
      metadata: { is_secret: Boolean(is_secret) },
    });

    return res.json({ success: true, message: "Test case updated" });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Failed to update test case",
        500,
        "TEST_CASE_UPDATE_FAILED",
      ),
    );
  }
};

/**
 * DELETE /api/admin/test-cases/:id
 * Delete a test case.
 */
const deleteTestCase = async (req, res, next) => {
  try {
    assertPermission(req, "delete_content");
    const { id } = req.params;

    const [rows] = await db.query(
      "SELECT problem_id FROM test_cases WHERE test_case_id = ?",
      [id],
    );

    const [result] = await db.query(
      "DELETE FROM test_cases WHERE test_case_id = ?",
      [id],
    );

    if (result.affectedRows === 0) {
      throw new AppError("Test case not found", 404, "NOT_FOUND");
    }

    if (rows[0]?.problem_id) {
      problemExecutionCache.invalidateProblem(rows[0].problem_id);
      invalidateProblemMetadataCaches();
    }

    console.log(`🗑️  Test case ${id} deleted`);
    await recordAudit(req, {
      action: "test_case.delete",
      entityType: "test_case",
      entityId: id,
      summary: `Deleted test case ${id}`,
    });

    return res.json({ success: true, message: "Test case deleted" });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Failed to delete test case",
        500,
        "TEST_CASE_DELETE_FAILED",
      ),
    );
  }
};

// ==============================
// Tags
// ==============================

const getTags = async (req, res, next) => {
  try {
    const tags = await referenceDataCache.getOrSet("admin:tags", async () => {
      const [rows] = await db.query(
      `SELECT t.tag_id, t.name, t.slug, t.category, t.description, t.created_at,
              COUNT(pt.problem_id) AS problem_count
       FROM tags t
       LEFT JOIN problem_tags pt ON t.tag_id = pt.tag_id
       GROUP BY t.tag_id, t.name, t.slug, t.category, t.description, t.created_at
       ORDER BY t.category ASC, t.name ASC`,
      );
      return rows;
    });

    return res.json({ success: true, data: tags });
  } catch (error) {
    return next(new AppError("Failed to fetch tags", 500, "TAGS_FAILED"));
  }
};

// ==============================
// User Management
// ==============================

/**
 * GET /api/admin/users
 * List all users with their game stats.
 *
 * Phase 1 change: now selects disabled_at so the frontend can correctly
 * reflect account status in badges, filters, and summary counts.
 */

const bulkImportProblems = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const { problems } = req.body;

    if (!problems || !Array.isArray(problems) || problems.length === 0) {
      throw new AppError(
        "Request body must include a 'problems' array with at least one problem",
        400,
        "VALIDATION_ERROR",
      );
    }

    const results = {
      total: problems.length,
      imported: 0,
      skipped: 0,
      duplicates: 0,
      errors: [],
      warnings: [],
    };

    // Get all concepts for matching by name
    const [existingConcepts] = await db.query(
      "SELECT concept_id, name FROM concepts",
    );
    const conceptMap = {};
    existingConcepts.forEach((c) => {
      conceptMap[c.name.toLowerCase()] = c.concept_id;
    });

    for (let i = 0; i < problems.length; i++) {
      const problem = problems[i];
      const problemLabel = `Problem #${i + 1} "${problem.title || "Untitled"}"`;

      try {
        // Validate required fields
        if (!problem.title || !problem.title.trim()) {
          results.errors.push(`${problemLabel}: Missing title`);
          results.skipped++;
          continue;
        }
        if (!problem.description || !problem.description.trim()) {
          results.errors.push(`${problemLabel}: Missing description`);
          results.skipped++;
          continue;
        }
        if (
          !problem.difficulty ||
          !["Easy", "Medium", "Hard"].includes(problem.difficulty)
        ) {
          results.errors.push(
            `${problemLabel}: Invalid difficulty (must be Easy, Medium, or Hard)`,
          );
          results.skipped++;
          continue;
        }
        if (!problem.concept_name || !problem.concept_name.trim()) {
          results.errors.push(`${problemLabel}: Missing concept name`);
          results.skipped++;
          continue;
        }

        validateProblemFormat(
          problem.problem_format,
          problem.function_signature,
        );
        const resolvedProblemFormat = resolveProblemFormat(
          problem.problem_format,
          problem.function_signature,
        );
        const qualityDefaults = defaultQualityForDifficulty(problem.difficulty);
        const resolvedEstimatedTime = parsePositiveInt(
          problem.estimated_time_sec,
          qualityDefaults.estimated_time_sec,
        );
        const resolvedXpReward = parsePositiveInt(
          problem.xp_reward,
          qualityDefaults.xp_reward,
        );
        const resolvedPoints = parsePositiveInt(
          problem.points,
          qualityDefaults.points,
        );
        const curriculum = resolveCurriculumMetadata({
          learning_goal: problem.learning_goal,
          pattern_type: problem.pattern_type,
          cognitive_level: problem.cognitive_level,
          hint_level: problem.hint_level,
          is_assessment: problem.is_assessment,
          problem_type: problem.problem_type,
          practice_type: problem.practice_type,
          difficulty: problem.difficulty,
        });
        const resolvedProblemType = problem.problem_type || "competitive";
        const qualityWarnings = collectImportQualityWarnings(
          problem,
          resolvedProblemFormat,
        );

        // Find or create concept
        const conceptNameLower = problem.concept_name.trim().toLowerCase();
        let conceptId = conceptMap[conceptNameLower];

        if (!conceptId) {
          // Check if it exists in DB but wasn't in our map
          const [existing] = await db.query(
            "SELECT concept_id FROM concepts WHERE LOWER(name) = ?",
            [conceptNameLower],
          );
          if (existing.length > 0) {
            conceptId = existing[0].concept_id;
            conceptMap[conceptNameLower] = conceptId;
          } else {
            // Create new concept
            const [newConcept] = await db.query(
              "INSERT INTO concepts (name) VALUES (?)",
              [problem.concept_name.trim()],
            );
            conceptId = newConcept.insertId;
            conceptMap[conceptNameLower] = conceptId;
            logger.info(
              { conceptId, conceptName: problem.concept_name },
              "Created concept during bulk import",
            );
          }
        }

        // --------------------------------------------------
        // Duplicate check: same normalized title + concept + problem type.
        // This prevents re-importing the same file from doubling the bank.
        // --------------------------------------------------
        try {
          await assertProblemTitleAvailable({
            title: problem.title,
            conceptId,
            problemType: resolvedProblemType,
          });
        } catch (error) {
          if (!(error instanceof AppError) || error.errorCode !== "DUPLICATE_PROBLEM") {
            throw error;
          }
          results.duplicates++;
          results.skipped++;
          logger.info(
            { title: problem.title, conceptId, problemType: resolvedProblemType },
            "Skipped duplicate problem during bulk import",
          );
          continue;
        }

        // Insert problem
        const [probResult] = await db.query(
          `INSERT INTO problems (
            concept_id, title, description, difficulty, problem_type,
            practice_type, order_num, hint, explanation, function_signature,
            problem_format, estimated_time_sec, xp_reward, points,
            learning_goal, pattern_type, cognitive_level, hint_level,
            is_assessment, variant_group
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            conceptId,
            problem.title.trim(),
            problem.description.trim(),
            problem.difficulty,
            resolvedProblemType,
            problem.practice_type || "practice",
            problem.order_num || 0,
            problem.hint || null,
            problem.explanation || null,
            problem.function_signature || null,
            resolvedProblemFormat,
            resolvedEstimatedTime,
            resolvedXpReward,
            resolvedPoints,
            curriculum.learning_goal,
            curriculum.pattern_type,
            curriculum.cognitive_level,
            curriculum.hint_level,
            curriculum.is_assessment,
            problem.variant_group?.trim() || null,
          ],
        );
        const problemId = probResult.insertId;
        await syncProblemTags(problemId, problem.tags);

        // Insert test cases if provided
        if (problem.test_cases && Array.isArray(problem.test_cases)) {
          let tcCount = 0;
          for (const tc of problem.test_cases) {
            if (tc.input_data !== undefined && tc.expected_output !== undefined) {
              const normalizedInputData = normalizeInputData(
                tc.input_data,
                resolvedProblemFormat,
                problem.function_signature,
              );
              const normalizedExpectedOutput = normalizeExpectedOutput(
                tc.expected_output,
              );

              await db.query(
                "INSERT INTO test_cases (problem_id, input_data, expected_output, is_secret) VALUES (?, ?, ?, ?)",
                [
                  problemId,
                  normalizedInputData,
                  normalizedExpectedOutput,
                  Boolean(tc.is_secret),
                ],
              );
              tcCount++;
            }
          }
          logger.info(
            { problemId, title: problem.title, testCases: tcCount },
            "Imported problem with test cases",
          );
        } else {
          logger.warn(
            { problemId, title: problem.title },
            "Imported problem without test cases",
          );
        }

        for (const warning of qualityWarnings) {
          results.warnings.push(`${problemLabel}: ${warning}`);
        }

        results.imported++;
      } catch (error) {
        if (isProblemIdentityDuplicateError(error)) {
          results.duplicates++;
          results.skipped++;
          logger.info(
            { title: problem.title },
            "Skipped duplicate problem during bulk import",
          );
          continue;
        }
        results.errors.push(`${problemLabel}: ${error.message}`);
        results.skipped++;
      }
    }

    if (results.imported > 0) {
      invalidateProblemMetadataCaches();
    }

    // Determine HTTP status: 200 if all imported, 207 if partial
    const statusCode = results.imported === results.total ? 200 : 207;
    await recordAudit(req, {
      action: "problem.bulk_import",
      category: "import",
      severity: results.skipped > 0 || results.warnings.length > 0 ? "warning" : "info",
      status: results.errors.length > 0 ? "failed" : "success",
      entityType: "problem_import",
      entityId: null,
      summary: `Bulk imported ${results.imported} of ${results.total} problems`,
      metadata: {
        imported: results.imported,
        skipped: results.skipped,
        duplicates: results.duplicates,
        errors: results.errors.length,
        warnings: results.warnings.length,
      },
    });

    return res.status(statusCode).json({
      success: results.errors.length === 0,
      message: `Imported ${results.imported} of ${results.total} problems. ${results.skipped} skipped${results.duplicates > 0 ? ` (${results.duplicates} duplicate${results.duplicates === 1 ? "" : "s"})` : ""}.`,
      data: results,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error({ err: error }, "Bulk import failed");
    return next(
      new AppError("Failed to import problems", 500, "BULK_IMPORT_FAILED"),
    );
  }
};

// ==============================

module.exports = {
  getConcepts,
  createConcept,
  updateConcept,
  deleteConcept,
  getProblems,
  getArchivedProblems,
  getProblemReadiness,
  createProblem,
  updateProblem,
  deleteProblem,
  restoreProblem,
  bulkArchiveProblems,
  getTags,
  getTestCases,
  createTestCase,
  updateTestCase,
  deleteTestCase,
  bulkImportProblems,
};
