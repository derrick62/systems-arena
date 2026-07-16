-- Phase 2: content quality metadata.
-- Adds problem calibration fields and skill tags for curriculum/admin quality control.

ALTER TABLE problems
  ADD COLUMN IF NOT EXISTS estimated_time_sec INT NOT NULL DEFAULT 300 AFTER problem_format,
  ADD COLUMN IF NOT EXISTS xp_reward INT NOT NULL DEFAULT 10 AFTER estimated_time_sec,
  ADD COLUMN IF NOT EXISTS points INT NOT NULL DEFAULT 100 AFTER xp_reward;

UPDATE problems
SET
  estimated_time_sec = CASE
    WHEN difficulty = 'Easy' THEN 300
    WHEN difficulty = 'Medium' THEN 600
    ELSE 900
  END,
  xp_reward = CASE
    WHEN difficulty = 'Easy' THEN 10
    WHEN difficulty = 'Medium' THEN 20
    ELSE 35
  END,
  points = CASE
    WHEN difficulty = 'Easy' THEN 100
    WHEN difficulty = 'Medium' THEN 200
    ELSE 350
  END
WHERE estimated_time_sec = 300
  AND xp_reward = 10
  AND points = 100;

CREATE TABLE IF NOT EXISTS tags (
  tag_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  category ENUM('skill', 'pattern', 'topic', 'difficulty', 'meta') NOT NULL DEFAULT 'skill',
  description TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tags_category (category),
  INDEX idx_tags_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS problem_tags (
  problem_id INT NOT NULL,
  tag_id INT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (problem_id, tag_id),
  FOREIGN KEY (problem_id) REFERENCES problems(problem_id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id) REFERENCES tags(tag_id) ON DELETE CASCADE,
  INDEX idx_problem_tags_tag (tag_id),
  INDEX idx_problem_tags_primary (problem_id, is_primary)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @idx_exists = (
  SELECT COUNT(1)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'problems'
    AND index_name = 'idx_problems_quality'
);
SET @sql = IF(
  @idx_exists = 0,
  'CREATE INDEX idx_problems_quality ON problems (difficulty, estimated_time_sec, xp_reward, points)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
