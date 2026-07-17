-- Learner-facing controlled actions, investigation, verification, evaluation, and progression.

CREATE TABLE IF NOT EXISTS incident_actions (
  incident_action_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, incident_session_id BIGINT UNSIGNED NOT NULL,
  user_id INT NOT NULL, action_type VARCHAR(60) NOT NULL, target VARCHAR(120) NULL,
  request_payload JSON NULL, result_payload JSON NULL, mutation TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('succeeded','rejected','failed') NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (incident_action_id), KEY idx_incident_actions_timeline (incident_session_id, incident_action_id),
  CONSTRAINT fk_incident_actions_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE,
  CONSTRAINT fk_incident_actions_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_hypotheses (
  hypothesis_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, incident_session_id BIGINT UNSIGNED NOT NULL,
  statement VARCHAR(1000) NOT NULL, status ENUM('proposed','supported','rejected','confirmed') NOT NULL DEFAULT 'proposed',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (hypothesis_id), KEY idx_hypotheses_session (incident_session_id, hypothesis_id),
  CONSTRAINT fk_hypotheses_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_notes (
  note_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, incident_session_id BIGINT UNSIGNED NOT NULL,
  body TEXT NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (note_id), KEY idx_notes_session (incident_session_id, note_id),
  CONSTRAINT fk_notes_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_evidence_attachments (
  incident_session_id BIGINT UNSIGNED NOT NULL, evidence_id BIGINT UNSIGNED NOT NULL, annotation VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (incident_session_id, evidence_id),
  CONSTRAINT fk_attachment_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE,
  CONSTRAINT fk_attachment_evidence FOREIGN KEY (evidence_id) REFERENCES scenario_runtime_evidence(evidence_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_hint_usage (
  hint_usage_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, incident_session_id BIGINT UNSIGNED NOT NULL,
  scenario_hint_id INT UNSIGNED NOT NULL, used_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (hint_usage_id), UNIQUE KEY uq_incident_hint (incident_session_id, scenario_hint_id),
  CONSTRAINT fk_hint_usage_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE,
  CONSTRAINT fk_hint_usage_hint FOREIGN KEY (scenario_hint_id) REFERENCES scenario_hints(scenario_hint_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_verifications (
  verification_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, incident_session_id BIGINT UNSIGNED NOT NULL,
  idempotency_key VARCHAR(100) NOT NULL, status ENUM('passed','failed') NOT NULL, checks JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (verification_id),
  UNIQUE KEY uq_incident_verification_key (incident_session_id, idempotency_key),
  CONSTRAINT fk_verification_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_reports (
  incident_report_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, incident_session_id BIGINT UNSIGNED NOT NULL,
  impact TEXT NOT NULL, symptoms TEXT NOT NULL, root_cause TEXT NOT NULL, evidence_summary TEXT NOT NULL,
  mitigation TEXT NOT NULL, prevention TEXT NOT NULL, follow_up TEXT NULL, submitted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (incident_report_id), UNIQUE KEY uq_incident_report_session (incident_session_id),
  CONSTRAINT fk_report_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS incident_evaluations (
  incident_evaluation_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, incident_session_id BIGINT UNSIGNED NOT NULL,
  diagnosis_score TINYINT UNSIGNED NOT NULL, evidence_score TINYINT UNSIGNED NOT NULL,
  safety_score TINYINT UNSIGNED NOT NULL, verification_score TINYINT UNSIGNED NOT NULL,
  communication_score TINYINT UNSIGNED NOT NULL, overall_score TINYINT UNSIGNED NOT NULL,
  summary TEXT NOT NULL, feedback JSON NOT NULL, evaluated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (incident_evaluation_id), UNIQUE KEY uq_incident_evaluation_session (incident_session_id),
  CONSTRAINT fk_evaluation_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS competency_evidence (
  competency_evidence_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, user_id INT NOT NULL,
  incident_session_id BIGINT UNSIGNED NOT NULL, competency_id INT UNSIGNED NOT NULL,
  score TINYINT UNSIGNED NOT NULL, evidence_summary VARCHAR(500) NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (competency_evidence_id), UNIQUE KEY uq_competency_session (incident_session_id, competency_id),
  KEY idx_competency_user (user_id, competency_id, created_at),
  CONSTRAINT fk_competency_evidence_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_competency_evidence_session FOREIGN KEY (incident_session_id) REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE,
  CONSTRAINT fk_competency_evidence_competency FOREIGN KEY (competency_id) REFERENCES competencies(competency_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
