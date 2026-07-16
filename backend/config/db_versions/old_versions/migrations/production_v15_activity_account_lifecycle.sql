ALTER TABLE users
  ADD COLUMN last_seen_at datetime DEFAULT NULL AFTER last_active_date,
  ADD COLUMN active_seconds_total int(11) NOT NULL DEFAULT 0 AFTER last_seen_at,
  ADD COLUMN self_deactivated_at datetime DEFAULT NULL AFTER disabled_reason,
  ADD COLUMN deletion_requested_at datetime DEFAULT NULL AFTER self_deactivated_at,
  ADD COLUMN deletion_request_reason varchar(255) DEFAULT NULL AFTER deletion_requested_at,
  ADD COLUMN anonymized_at datetime DEFAULT NULL AFTER deletion_request_reason,
  ADD KEY idx_users_last_seen_at (last_seen_at),
  ADD KEY idx_users_lifecycle (self_deactivated_at, deletion_requested_at, anonymized_at);

CREATE TABLE IF NOT EXISTS user_activity_events (
  event_id bigint unsigned NOT NULL AUTO_INCREMENT,
  user_id int(11) NOT NULL,
  event_type varchar(64) NOT NULL,
  context varchar(64) DEFAULT NULL,
  entity_type varchar(64) DEFAULT NULL,
  entity_id varchar(80) DEFAULT NULL,
  duration_seconds int(11) DEFAULT NULL,
  metadata json DEFAULT NULL,
  ip_address varchar(45) DEFAULT NULL,
  user_agent varchar(255) DEFAULT NULL,
  created_at datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (event_id),
  KEY idx_activity_user_created (user_id, created_at DESC),
  KEY idx_activity_type_created (event_type, created_at DESC),
  KEY idx_activity_entity (entity_type, entity_id),
  CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_active_sessions (
  active_session_id bigint unsigned NOT NULL AUTO_INCREMENT,
  user_id int(11) NOT NULL,
  source varchar(64) NOT NULL DEFAULT 'web',
  started_at datetime NOT NULL DEFAULT current_timestamp(),
  last_seen_at datetime NOT NULL DEFAULT current_timestamp(),
  ended_at datetime DEFAULT NULL,
  duration_seconds int(11) NOT NULL DEFAULT 0,
  ended_reason varchar(64) DEFAULT NULL,
  ip_address varchar(45) DEFAULT NULL,
  user_agent varchar(255) DEFAULT NULL,
  PRIMARY KEY (active_session_id),
  KEY idx_active_sessions_user_started (user_id, started_at DESC),
  KEY idx_active_sessions_open (user_id, ended_at),
  CONSTRAINT fk_active_sessions_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
