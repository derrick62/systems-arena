CREATE TABLE IF NOT EXISTS `legal_documents` (
  `document_key` varchar(64) NOT NULL,
  `title` varchar(120) NOT NULL,
  `version` varchar(32) NOT NULL,
  `effective_date` date NOT NULL,
  `public_path` varchar(255) NOT NULL,
  `summary` text DEFAULT NULL,
  `required_for_registration` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`document_key`),
  KEY `idx_legal_documents_required` (`required_for_registration`, `effective_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_legal_acceptances` (
  `acceptance_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `document_key` varchar(64) NOT NULL,
  `document_version` varchar(32) NOT NULL,
  `accepted_at` datetime NOT NULL DEFAULT current_timestamp(),
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`acceptance_id`),
  UNIQUE KEY `uq_user_legal_document_version` (`user_id`, `document_key`, `document_version`),
  KEY `idx_user_legal_user_created` (`user_id`, `accepted_at`),
  KEY `idx_user_legal_document_version` (`document_key`, `document_version`),
  CONSTRAINT `fk_user_legal_acceptance_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_legal_acceptance_document` FOREIGN KEY (`document_key`) REFERENCES `legal_documents` (`document_key`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `legal_documents`
  (`document_key`, `title`, `version`, `effective_date`, `public_path`, `summary`, `required_for_registration`)
VALUES
  ('privacy_policy', 'Privacy Policy', '2026-07-05', '2026-07-05', '/legal/privacy', 'Explains account, learning, match, submission, technical, security, and admin data handling.', 1),
  ('terms_of_use', 'Terms of Use', '2026-07-05', '2026-07-05', '/legal/terms', 'Sets account, platform, code execution, competition, availability, and liability terms.', 1),
  ('acceptable_use', 'Acceptable Use Policy', '2026-07-05', '2026-07-05', '/legal/acceptable-use', 'Prohibits malicious code, runner abuse, cheating, scraping hidden tests, and platform disruption.', 1),
  ('ip_policy', 'Intellectual Property Policy', '2026-07-05', '2026-07-05', '/legal/ip-policy', 'Defines platform IP, submitted-code license, contributor content, feedback, and takedown handling.', 1),
  ('data_retention', 'Data Retention Policy', '2026-07-05', '2026-07-05', '/legal/data-retention', 'Defines target retention windows for accounts, submissions, logs, audits, backups, and deletion requests.', 1),
  ('data_inventory', 'Internal Data Inventory', '2026-07-05', '2026-07-05', '/docs/legal/data-inventory', 'Summarizes major data domains, purposes, storage, access, and sensitive handling rules.', 0)
ON DUPLICATE KEY UPDATE
  `title` = VALUES(`title`),
  `version` = VALUES(`version`),
  `effective_date` = VALUES(`effective_date`),
  `public_path` = VALUES(`public_path`),
  `summary` = VALUES(`summary`),
  `required_for_registration` = VALUES(`required_for_registration`);
