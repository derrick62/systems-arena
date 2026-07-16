-- Authoritative incident lifecycle, active-session uniqueness, and timeline.

-- Retain the most recently updated active session for each learner/scenario pair.
-- Older duplicates predate the lifecycle uniqueness rule and are safely closed.
UPDATE incident_sessions duplicate_session
JOIN incident_sessions retained_session
  ON retained_session.user_id = duplicate_session.user_id
 AND retained_session.scenario_id = duplicate_session.scenario_id
 AND retained_session.status IN ('briefing','provisioning','investigating','mitigating','verifying','reporting','evaluating')
 AND duplicate_session.status IN ('briefing','provisioning','investigating','mitigating','verifying','reporting','evaluating')
 AND (
   retained_session.updated_at > duplicate_session.updated_at
   OR (retained_session.updated_at = duplicate_session.updated_at
       AND retained_session.incident_session_id > duplicate_session.incident_session_id)
 )
SET duplicate_session.status = 'abandoned',
    duplicate_session.completed_at = COALESCE(duplicate_session.completed_at, NOW()),
    duplicate_session.updated_at = NOW();

ALTER TABLE incident_sessions
  ADD COLUMN state_version INT UNSIGNED NOT NULL DEFAULT 1 AFTER status,
  ADD COLUMN last_transition_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP AFTER state_version,
  ADD COLUMN abandoned_at DATETIME NULL AFTER completed_at,
  ADD COLUMN active_marker TINYINT
    GENERATED ALWAYS AS (
      CASE WHEN status IN ('briefing','provisioning','investigating','mitigating','verifying','reporting','evaluating')
           THEN 1 ELSE NULL END
    ) STORED AFTER expires_at,
  ADD UNIQUE KEY uq_incident_sessions_active_scenario (user_id, scenario_id, active_marker);

CREATE TABLE IF NOT EXISTS incident_session_events (
  incident_event_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  incident_session_id BIGINT UNSIGNED NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  from_status VARCHAR(40) NULL,
  to_status VARCHAR(40) NULL,
  actor_type ENUM('learner','system','operator') NOT NULL,
  actor_user_id INT NULL,
  idempotency_key VARCHAR(100) NULL,
  reason VARCHAR(500) NULL,
  metadata JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (incident_event_id),
  UNIQUE KEY uq_incident_event_idempotency (incident_session_id, idempotency_key),
  KEY idx_incident_events_timeline (incident_session_id, created_at, incident_event_id),
  CONSTRAINT fk_incident_events_session FOREIGN KEY (incident_session_id)
    REFERENCES incident_sessions(incident_session_id) ON DELETE CASCADE,
  CONSTRAINT fk_incident_events_actor FOREIGN KEY (actor_user_id)
    REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO incident_session_events
  (incident_session_id, event_type, to_status, actor_type, actor_user_id, reason, created_at)
SELECT incident_session_id, 'session_created', status, 'system', user_id,
       'Lifecycle history initialized during migration.', created_at
FROM incident_sessions;
