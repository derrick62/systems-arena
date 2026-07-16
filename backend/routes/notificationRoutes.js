const express = require("express");
const router = express.Router();

const notificationController = require("../controllers/notificationController");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/", authMiddleware, notificationController.listNotifications);
router.get("/unread-count", authMiddleware, notificationController.getUnreadCount);
router.get("/preferences", authMiddleware, notificationController.getPreferences);
router.put("/preferences", authMiddleware, notificationController.updatePreferences);
router.patch("/:notificationId/read", authMiddleware, notificationController.markRead);
router.patch("/read-all", authMiddleware, notificationController.markAllRead);

module.exports = router;
