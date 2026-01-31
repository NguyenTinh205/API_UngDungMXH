const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notifications.controller");
const decodeAccessToken = require("../middlewares/auth.middleware");
router.get("/notifications/unread",decodeAccessToken,notificationController.getUnreadNotifications);
router.get("/notifications",decodeAccessToken,notificationController.getAllNotifications);
router.patch("/notifications/:id/read",decodeAccessToken,notificationController.markNotificationAsRead);
module.exports=router
