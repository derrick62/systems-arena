const notificationModel = require("../models/notificationModel");

exports.listNotifications = async (req, res, next) => {
  try {
    const notifications = await notificationModel.listForUser({
      userId: req.user.userId,
      limit: req.query.limit,
      offset: req.query.offset,
      type: req.query.type,
      unreadOnly: req.query.unread === "true",
    });
    const unreadCount = await notificationModel.getUnreadCount(req.user.userId);

    res.json({ success: true, data: notifications, unreadCount });
  } catch (error) {
    next(error);
  }
};

exports.getUnreadCount = async (req, res, next) => {
  try {
    const unreadCount = await notificationModel.getUnreadCount(req.user.userId);
    res.json({ success: true, unreadCount });
  } catch (error) {
    next(error);
  }
};

exports.markRead = async (req, res, next) => {
  try {
    const notificationId = Number(req.params.notificationId);
    if (!notificationId) {
      return res.status(400).json({
        success: false,
        message: "A valid notification id is required.",
      });
    }

    const updated = await notificationModel.markRead({
      userId: req.user.userId,
      notificationId,
    });

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    const unreadCount = await notificationModel.getUnreadCount(req.user.userId);
    return res.json({ success: true, unreadCount });
  } catch (error) {
    return next(error);
  }
};

exports.markAllRead = async (req, res, next) => {
  try {
    const updatedCount = await notificationModel.markAllRead(req.user.userId);
    res.json({ success: true, updatedCount, unreadCount: 0 });
  } catch (error) {
    next(error);
  }
};

exports.getPreferences = async (req, res, next) => {
  try {
    const preferences = await notificationModel.getPreferences(req.user.userId);
    res.json({ success: true, data: preferences });
  } catch (error) {
    next(error);
  }
};

exports.updatePreferences = async (req, res, next) => {
  try {
    const preferences = await notificationModel.updatePreferences(
      req.user.userId,
      req.body || {},
    );
    res.json({ success: true, data: preferences });
  } catch (error) {
    next(error);
  }
};
