-- ============================================
-- PRODUCTION v12 - USER NOTIFICATIONS
-- Durable in-app notifications with realtime Socket.io delivery.
-- ============================================

CREATE TABLE IF NOT EXISTS notifications (
  notification_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  event_key VARCHAR(190) DEFAULT NULL,
  type VARCHAR(64) NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT DEFAULT NULL,
  action_url VARCHAR(255) DEFAULT NULL,
  metadata JSON DEFAULT NULL,
  read_at DATETIME DEFAULT NULL,
  expires_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id),
  UNIQUE KEY uq_notifications_user_event (user_id, event_key),
  KEY idx_notifications_user_created (user_id, created_at DESC, notification_id DESC),
  KEY idx_notifications_user_unread (user_id, read_at, created_at DESC),
  KEY idx_notifications_expires_at (expires_at),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
