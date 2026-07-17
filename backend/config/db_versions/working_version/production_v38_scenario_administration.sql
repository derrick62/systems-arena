ALTER TABLE `scenario_versions`
  ADD COLUMN `lifecycle_status` enum('draft','review','published','archived') NOT NULL DEFAULT 'draft' AFTER `version_number`,
  ADD COLUMN `fault_config` json DEFAULT NULL AFTER `runtime_key`,
  ADD COLUMN `runtime_config` json DEFAULT NULL AFTER `fault_config`,
  ADD COLUMN `evidence_config` json DEFAULT NULL AFTER `runtime_config`,
  ADD COLUMN `recovery_assertions` json DEFAULT NULL AFTER `evidence_config`,
  ADD COLUMN `created_by` int DEFAULT NULL AFTER `recovery_assertions`,
  ADD COLUMN `reviewed_at` datetime DEFAULT NULL AFTER `created_by`,
  ADD CONSTRAINT `fk_scenario_versions_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL;

UPDATE `scenario_versions`
SET `lifecycle_status` = IF(`published_at` IS NULL, 'draft', 'published'),
    `fault_config` = COALESCE(`fault_config`, JSON_OBJECT('type','configuration_mismatch','target','order-worker')),
    `runtime_config` = COALESCE(`runtime_config`, JSON_OBJECT('provider','embedded-worker-queue-v1')),
    `evidence_config` = COALESCE(`evidence_config`, JSON_ARRAY('runtime_log','service_health','queue_metric','system_event')),
    `recovery_assertions` = COALESCE(`recovery_assertions`, JSON_ARRAY('worker_connected','queue_drained','orders_completed_once','stable'));

CREATE TABLE `scenario_preview_runs` (
  `scenario_preview_run_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `scenario_version_id` int unsigned NOT NULL,
  `requested_by` int DEFAULT NULL,
  `status` enum('passed','failed') NOT NULL,
  `validation_result` json NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`scenario_preview_run_id`),
  KEY `idx_scenario_preview_version_created` (`scenario_version_id`,`created_at`),
  CONSTRAINT `fk_scenario_preview_version` FOREIGN KEY (`scenario_version_id`) REFERENCES `scenario_versions` (`scenario_version_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_scenario_preview_user` FOREIGN KEY (`requested_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
