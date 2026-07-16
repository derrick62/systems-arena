-- Systems Arena scenario catalogue and durable incident-session foundation.

CREATE TABLE IF NOT EXISTS competencies (
  competency_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  competency_key VARCHAR(80) NOT NULL,
  name VARCHAR(140) NOT NULL,
  description TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (competency_id),
  UNIQUE KEY uq_competencies_key (competency_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scenarios (
  scenario_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(120) NOT NULL,
  title VARCHAR(180) NOT NULL,
  summary TEXT NOT NULL,
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
  current_version_id INT UNSIGNED NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (scenario_id),
  UNIQUE KEY uq_scenarios_slug (slug),
  KEY idx_scenarios_status (status),
  CONSTRAINT fk_scenarios_created_by FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scenario_versions (
  scenario_version_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  scenario_id INT UNSIGNED NOT NULL,
  version_number INT UNSIGNED NOT NULL,
  difficulty ENUM('foundational', 'intermediate', 'advanced') NOT NULL,
  severity VARCHAR(20) NOT NULL,
  estimated_minutes SMALLINT UNSIGNED NOT NULL,
  impact TEXT NOT NULL,
  initial_alert TEXT NOT NULL,
  objectives JSON NOT NULL,
  stack JSON NOT NULL,
  runtime_key VARCHAR(120) NOT NULL,
  published_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (scenario_version_id),
  UNIQUE KEY uq_scenario_versions_number (scenario_id, version_number),
  CONSTRAINT fk_scenario_versions_scenario FOREIGN KEY (scenario_id) REFERENCES scenarios(scenario_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE scenarios
  ADD CONSTRAINT fk_scenarios_current_version
  FOREIGN KEY (current_version_id) REFERENCES scenario_versions(scenario_version_id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS scenario_version_competencies (
  scenario_version_id INT UNSIGNED NOT NULL,
  competency_id INT UNSIGNED NOT NULL,
  display_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (scenario_version_id, competency_id),
  CONSTRAINT fk_svc_version FOREIGN KEY (scenario_version_id) REFERENCES scenario_versions(scenario_version_id) ON DELETE CASCADE,
  CONSTRAINT fk_svc_competency FOREIGN KEY (competency_id) REFERENCES competencies(competency_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scenario_services (
  scenario_service_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  scenario_version_id INT UNSIGNED NOT NULL,
  service_key VARCHAR(80) NOT NULL,
  display_name VARCHAR(140) NOT NULL,
  service_type VARCHAR(60) NOT NULL,
  display_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (scenario_service_id),
  UNIQUE KEY uq_scenario_service_key (scenario_version_id, service_key),
  CONSTRAINT fk_scenario_services_version FOREIGN KEY (scenario_version_id) REFERENCES scenario_versions(scenario_version_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scenario_artifacts (
  scenario_artifact_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  scenario_version_id INT UNSIGNED NOT NULL,
  artifact_key VARCHAR(100) NOT NULL,
  artifact_type ENUM('code', 'configuration', 'log', 'metric', 'event', 'documentation') NOT NULL,
  title VARCHAR(180) NOT NULL,
  visibility ENUM('initial', 'discoverable', 'hidden') NOT NULL DEFAULT 'discoverable',
  metadata JSON NULL,
  display_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (scenario_artifact_id),
  UNIQUE KEY uq_scenario_artifact_key (scenario_version_id, artifact_key),
  CONSTRAINT fk_scenario_artifacts_version FOREIGN KEY (scenario_version_id) REFERENCES scenario_versions(scenario_version_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scenario_hints (
  scenario_hint_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  scenario_version_id INT UNSIGNED NOT NULL,
  hint_order SMALLINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (scenario_hint_id),
  UNIQUE KEY uq_scenario_hint_order (scenario_version_id, hint_order),
  CONSTRAINT fk_scenario_hints_version FOREIGN KEY (scenario_version_id) REFERENCES scenario_versions(scenario_version_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_sessions (
  incident_session_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id CHAR(36) NOT NULL,
  user_id INT NOT NULL,
  scenario_id INT UNSIGNED NOT NULL,
  scenario_version_id INT UNSIGNED NOT NULL,
  status ENUM('briefing', 'provisioning', 'investigating', 'mitigating', 'verifying', 'reporting', 'evaluating', 'evaluated', 'abandoned', 'expired', 'provision_failed') NOT NULL DEFAULT 'briefing',
  started_at DATETIME NULL,
  completed_at DATETIME NULL,
  expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (incident_session_id),
  UNIQUE KEY uq_incident_sessions_public_id (public_id),
  KEY idx_incident_sessions_user_status (user_id, status, updated_at),
  KEY idx_incident_sessions_scenario (scenario_id, scenario_version_id),
  CONSTRAINT fk_incident_sessions_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
  CONSTRAINT fk_incident_sessions_scenario FOREIGN KEY (scenario_id) REFERENCES scenarios(scenario_id) ON DELETE RESTRICT,
  CONSTRAINT fk_incident_sessions_version FOREIGN KEY (scenario_version_id) REFERENCES scenario_versions(scenario_version_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO competencies (competency_key, name, description) VALUES
  ('log-investigation', 'Log investigation', 'Use structured logs and timestamps to isolate failures.'),
  ('queue-diagnosis', 'Queue diagnosis', 'Understand asynchronous work, backlogs, retries, and worker health.'),
  ('configuration-debugging', 'Configuration debugging', 'Distinguish configuration failures from code and infrastructure failures.'),
  ('recovery-verification', 'Recovery verification', 'Prove recovery and check for regressions or duplicate work.')
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

INSERT INTO scenarios (slug, title, summary, status)
VALUES ('worker-queue-outage', 'Worker Queue Outage', 'Orders are accepted by the API, but background processing stopped after a configuration change.', 'published')
ON DUPLICATE KEY UPDATE title = VALUES(title), summary = VALUES(summary), status = VALUES(status);

SET @worker_scenario_id := (SELECT scenario_id FROM scenarios WHERE slug = 'worker-queue-outage');

INSERT INTO scenario_versions (
  scenario_id, version_number, difficulty, severity, estimated_minutes,
  impact, initial_alert, objectives, stack, runtime_key, published_at
) VALUES (
  @worker_scenario_id, 1, 'foundational', 'SEV-2', 30,
  'Customers can place orders, but confirmation and fulfillment jobs remain pending.',
  'Pending order jobs have increased continuously for 12 minutes. API error rate remains normal.',
  JSON_ARRAY(
    'Separate healthy request intake from failed asynchronous processing.',
    'Use logs and queue state to identify the failing component.',
    'Restore processing without creating duplicate orders.',
    'Verify recovery and document the root cause.'
  ),
  JSON_ARRAY('Node.js', 'Redis', 'BullMQ', 'MySQL'),
  'worker-queue-outage-v1', NOW()
) ON DUPLICATE KEY UPDATE scenario_version_id = LAST_INSERT_ID(scenario_version_id);

SET @worker_version_id := (
  SELECT scenario_version_id FROM scenario_versions
  WHERE scenario_id = @worker_scenario_id AND version_number = 1
);

UPDATE scenarios SET current_version_id = @worker_version_id WHERE scenario_id = @worker_scenario_id;

INSERT IGNORE INTO scenario_version_competencies (scenario_version_id, competency_id, display_order)
SELECT @worker_version_id, competency_id,
  FIELD(competency_key, 'log-investigation', 'queue-diagnosis', 'configuration-debugging', 'recovery-verification')
FROM competencies
WHERE competency_key IN ('log-investigation', 'queue-diagnosis', 'configuration-debugging', 'recovery-verification');

INSERT IGNORE INTO scenario_services (scenario_version_id, service_key, display_name, service_type, display_order) VALUES
  (@worker_version_id, 'orders-api', 'Orders API', 'api', 1),
  (@worker_version_id, 'order-worker', 'Order Worker', 'worker', 2),
  (@worker_version_id, 'redis-primary', 'Redis Primary', 'queue', 3),
  (@worker_version_id, 'mysql', 'MySQL', 'database', 4);

