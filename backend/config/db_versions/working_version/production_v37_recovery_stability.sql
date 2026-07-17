-- Durable recovery observation window and completion timestamps.
ALTER TABLE incident_verifications
  MODIFY COLUMN status ENUM('observing','passed','failed') NOT NULL,
  ADD COLUMN observation_started_at DATETIME(3) NULL AFTER checks,
  ADD COLUMN completed_at DATETIME(3) NULL AFTER observation_started_at;
