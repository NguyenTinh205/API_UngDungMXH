const notification = require("../models/notification.model.js");
const { getIO, onlineUsers } = require("../socket/index.js");
const { ok, badRequest, conflict, serverError } = require("../utils/response");
const mapNotification = require("../utils/mapNotification");
const { isUUID } = require("validator");
const getUnreadNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 20, cursor } = req.query;

    const result = await notification.getUnreadNotifications({
      userId,
      limit: Number(limit),
      cursorTime: cursor || null,
    });

    return ok(res, 200, {
      notifications: result.notifications.map(mapNotification),
      nextCursor: result.nextCursor,
    });
  } catch (err) {
    console.error("getUnreadNotifications error:", err);
    return serverError(res);
  }
};
const getAllNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 20, cursor } = req.query;

    const result = await notification.getAllNotifications({
      userId,
      limit: Number(limit),
      cursorTime: cursor || null,
    });

    return ok(res, 200, {
      notifications: result.notifications.map(mapNotification),
      nextCursor: result.nextCursor,
    });
  } catch (err) {
    console.error("getAllNotifications error:", err);
    return serverError(res);
  }
};
const markNotificationAsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    if (!id || !isUUID(id)) {
      return badRequest(res, "Notification ID không hợp lệ");
    }

    const updated = await notification.markNotificationAsRead({
      notificationId: id,
      userId,
    });

    if (!updated) {
      return conflict(res, "Notification không tồn tại hoặc đã được đọc");
    }
    return ok(res, 200, { message: "Đã đánh dấu notification là đã đọc" });
  } catch (err) {
    console.error("markNotificationAsRead error:", err);
    return serverError(res);
  }
};
module.exports = {
  getUnreadNotifications,
  getAllNotifications,
  markNotificationAsRead,
};
