-- Retained, replayable evidence stream for learner-owned scenario runtimes.

CREATE TABLE IF NOT EXISTS scenario_runtime_evidence (
  evidence_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  scenario_runtime_id BIGINT UNSIGNED NOT NULL,
  category ENUM('log','health','metric','configuration','deployment','system_event') NOT NULL,
  source VARCHAR(80) NOT NULL,
  severity ENUM('debug','info','warning','error','critical') NOT NULL DEFAULT 'info',
  message VARCHAR(1000) NOT NULL,
  correlation_id VARCHAR(100) NULL,
  metadata JSON NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (evidence_id),
  KEY idx_runtime_evidence_replay (scenario_runtime_id, evidence_id),
  KEY idx_runtime_evidence_filter (scenario_runtime_id, category, source, severity, evidence_id),
  KEY idx_runtime_evidence_correlation (scenario_runtime_id, correlation_id),
  CONSTRAINT fk_runtime_evidence_runtime FOREIGN KEY (scenario_runtime_id)
    REFERENCES scenario_runtimes(scenario_runtime_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
