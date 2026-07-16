-- Phase 5: curriculum quality model
-- Adds instructional intent metadata so practice can teach patterns without
-- reusing arena prompts or over-revealing the solution.

ALTER TABLE concepts
  ADD COLUMN IF NOT EXISTS readiness_threshold_percent INT NOT NULL DEFAULT 80 AFTER competitive_problem_count,
  ADD COLUMN IF NOT EXISTS readiness_summary TEXT NULL AFTER readiness_threshold_percent;

ALTER TABLE problems
  ADD COLUMN IF NOT EXISTS learning_goal VARCHAR(255) NULL AFTER points,
  ADD COLUMN IF NOT EXISTS pattern_type VARCHAR(100) NULL AFTER learning_goal,
  ADD COLUMN IF NOT EXISTS cognitive_level ENUM('recall', 'apply', 'combine', 'transfer') NOT NULL DEFAULT 'apply' AFTER pattern_type,
  ADD COLUMN IF NOT EXISTS hint_level ENUM('none', 'light', 'medium', 'strong') NOT NULL DEFAULT 'medium' AFTER cognitive_level,
  ADD COLUMN IF NOT EXISTS is_assessment BOOLEAN NOT NULL DEFAULT FALSE AFTER hint_level,
  ADD COLUMN IF NOT EXISTS variant_group VARCHAR(100) NULL AFTER is_assessment;

UPDATE concepts
SET readiness_threshold_percent = 80,
    readiness_summary = CASE slug
      WHEN 'cpp-foundations' THEN 'Ready competitors can translate simple numeric and input/output tasks into complete C++ programs without relying on prompt wording.'
      WHEN 'cpp-control-flow' THEN 'Ready competitors can choose the correct branch structure, handle edge cases, and classify values confidently.'
      WHEN 'cpp-loops-iteration' THEN 'Ready competitors can recognize counting, accumulation, and repeated-processing patterns from unfamiliar stories.'
      WHEN 'cpp-functions' THEN 'Ready competitors can split logic into reusable functions and reason about parameters, returns, and scope.'
      WHEN 'cpp-arrays-vectors' THEN 'Ready competitors can scan collections, track aggregates, and use vector indexing safely.'
      WHEN 'cpp-strings' THEN 'Ready competitors can traverse and transform text while preserving exact output requirements.'
      WHEN 'cpp-algorithms' THEN 'Ready competitors can identify search, sort, math, and sequence patterns under time pressure.'
      ELSE readiness_summary
    END
WHERE readiness_summary IS NULL OR readiness_summary = '';

UPDATE problems p
JOIN concepts c ON p.concept_id = c.concept_id
SET
  p.pattern_type = CASE
    WHEN LOWER(p.title) LIKE '%sum%' OR LOWER(p.title) LIKE '%total%' OR LOWER(p.description) LIKE '%sum%' THEN 'accumulator'
    WHEN LOWER(p.title) LIKE '%count%' OR LOWER(p.description) LIKE '%count%' THEN 'counter'
    WHEN LOWER(p.title) LIKE '%max%' OR LOWER(p.title) LIKE '%largest%' OR LOWER(p.title) LIKE '%minimum%' OR LOWER(p.title) LIKE '%smallest%' THEN 'min-max'
    WHEN LOWER(p.title) LIKE '%sort%' THEN 'sorting'
    WHEN LOWER(p.title) LIKE '%search%' OR LOWER(p.title) LIKE '%find%' THEN 'searching'
    WHEN LOWER(p.title) LIKE '%string%' OR c.slug = 'cpp-strings' THEN 'string-traversal'
    WHEN c.slug = 'cpp-control-flow' THEN 'branching'
    WHEN c.slug = 'cpp-loops-iteration' THEN 'iteration'
    WHEN c.slug = 'cpp-functions' THEN 'function-design'
    WHEN c.slug = 'cpp-arrays-vectors' THEN 'array-scan'
    WHEN c.slug = 'cpp-algorithms' THEN 'algorithmic-pattern'
    ELSE 'core-syntax'
  END,
  p.cognitive_level = CASE
    WHEN p.problem_type = 'competitive' THEN 'transfer'
    WHEN p.practice_type = 'guided' THEN 'recall'
    WHEN p.difficulty = 'Hard' THEN 'combine'
    WHEN p.difficulty = 'Medium' THEN 'apply'
    ELSE 'apply'
  END,
  p.hint_level = CASE
    WHEN p.problem_type = 'competitive' THEN 'none'
    WHEN p.practice_type = 'guided' THEN 'strong'
    WHEN p.difficulty = 'Hard' THEN 'light'
    WHEN p.difficulty = 'Medium' THEN 'medium'
    ELSE 'medium'
  END,
  p.is_assessment = CASE
    WHEN p.problem_type = 'competitive' THEN TRUE
    WHEN p.practice_type = 'practice' AND p.difficulty IN ('Medium', 'Hard') AND p.order_num >= 5 THEN TRUE
    ELSE FALSE
  END,
  p.variant_group = CONCAT(c.slug, '-', COALESCE(
    CASE
      WHEN LOWER(p.title) LIKE '%sum%' OR LOWER(p.title) LIKE '%total%' OR LOWER(p.description) LIKE '%sum%' THEN 'accumulator'
      WHEN LOWER(p.title) LIKE '%count%' OR LOWER(p.description) LIKE '%count%' THEN 'counter'
      WHEN LOWER(p.title) LIKE '%max%' OR LOWER(p.title) LIKE '%largest%' OR LOWER(p.title) LIKE '%minimum%' OR LOWER(p.title) LIKE '%smallest%' THEN 'min-max'
      WHEN LOWER(p.title) LIKE '%sort%' THEN 'sorting'
      WHEN LOWER(p.title) LIKE '%search%' OR LOWER(p.title) LIKE '%find%' THEN 'searching'
      WHEN LOWER(p.title) LIKE '%string%' OR c.slug = 'cpp-strings' THEN 'string-traversal'
      WHEN c.slug = 'cpp-control-flow' THEN 'branching'
      WHEN c.slug = 'cpp-loops-iteration' THEN 'iteration'
      WHEN c.slug = 'cpp-functions' THEN 'function-design'
      WHEN c.slug = 'cpp-arrays-vectors' THEN 'array-scan'
      WHEN c.slug = 'cpp-algorithms' THEN 'algorithmic-pattern'
      ELSE 'core-syntax'
    END,
    'core-syntax'
  )),
  p.learning_goal = CASE
    WHEN p.learning_goal IS NOT NULL AND p.learning_goal != '' THEN p.learning_goal
    WHEN p.problem_type = 'competitive' THEN CONCAT('Transfer ', c.name, ' skills to an unfamiliar timed arena problem.')
    WHEN p.practice_type = 'guided' THEN CONCAT('Isolate one ', c.name, ' idea before solving independently.')
    WHEN p.is_assessment = TRUE THEN CONCAT('Prove readiness by selecting the right ', c.name, ' pattern without direct guidance.')
    ELSE CONCAT('Practice recognizing and applying a reusable ', c.name, ' pattern.')
  END;

SET @idx := (
  SELECT COUNT(1)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'problems'
    AND INDEX_NAME = 'idx_problems_curriculum_quality'
);
SET @sql := IF(
  @idx = 0,
  'CREATE INDEX idx_problems_curriculum_quality ON problems (concept_id, problem_type, cognitive_level, is_assessment, pattern_type)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
