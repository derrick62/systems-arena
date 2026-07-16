-- Deterministic, session-isolated scenario runtime state for Phase 4.

CREATE TABLE IF NOT EXISTS scenario_runtimes (
  scenario_runtime_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  incident_session_id BIGINT UNSIGNED NOT NULL,
  runtime_identity CHAR(36) NOT NULL,
  provider ENUM('embedded','container') NOT NULL DEFAULT 'embedded',
  status ENUM('provisioning','running','resetting','failed','tearing_down','destroyed') NOT NULL DEFAULT 'provisioning',
  generation INT UNSIGNED NOT NULL DEFAULT 1,
  fault_key VARCHAR(120) NOT NULL,
  fault_config JSON NOT NULL,
  health_snapshot JSON NULL,
  provisioned_at DATETIME NULL,
  last_heartbeat_at DATETIME NULL,
  teardown_at DATETIME NULL,
  failure_reason VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (scenario_runtime_id),
  UNIQUE KEY uq_scenario_runtime_session (incident_session_id),
  UNIQUE KEY uq_scenario_runtime_identity (runtime_identity),
  KEY idx_scenario_runtime_cleanup (status, last_heartbeat_at),
  CONSTRAINT fk_scenario_runtime_session FOREIGN KEY (incident_session_id)
    REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scenario_runtime_services (
  runtime_service_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  scenario_runtime_id BIGINT UNSIGNED NOT NULL,
  service_key VARCHAR(80) NOT NULL,
  service_type VARCHAR(60) NOT NULL,
  health ENUM('healthy','degraded','critical','stopped') NOT NULL,
  details JSON NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (runtime_service_id),
  UNIQUE KEY uq_runtime_service (scenario_runtime_id, service_key),
  CONSTRAINT fk_runtime_service_runtime FOREIGN KEY (scenario_runtime_id)
    REFERENCES scenario_runtimes(scenario_runtime_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scenario_runtime_jobs (
  runtime_job_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  scenario_runtime_id BIGINT UNSIGNED NOT NULL,
  correlation_id VARCHAR(100) NOT NULL,
  job_type VARCHAR(80) NOT NULL,
  status ENUM('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
  payload JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (runtime_job_id),
  UNIQUE KEY uq_runtime_job_correlation (scenario_runtime_id, correlation_id),
  KEY idx_runtime_jobs_queue (scenario_runtime_id, status, created_at),
  CONSTRAINT fk_runtime_job_runtime FOREIGN KEY (scenario_runtime_id)
    REFERENCES scenario_runtimes(scenario_runtime_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
