const Follow = require("../models/follows.model");
const notifyFollow = require("../services/notifications/follow.notification.js");
const { getIO, onlineUsers } = require("../socket/index.js");

const { ok, badRequest, conflict, serverError } = require("../utils/response");
const { isUUID } = require("validator");

const followUser = async (req, res) => {
  try {
    const followerId = req.user.id;
    const followingId = req.params.id;
    const displayName = req.user.username || req.user.fullname || "Ai đó";

    if (!isUUID(followingId)) {
      return badRequest(res, "User ID không hợp lệ");
    }

    if (followerId === followingId) {
      return badRequest(res, "Không thể follow chính mình");
    }

    const followed = await Follow.followUser(followerId, followingId);
    if (!followed) {
      return conflict(res, "Bạn đã follow người này rồi");
    }

    const notification = await notifyFollow({
      userId: followingId,
      actorId: followerId,
      username: displayName,
    });

    if (notification) {
      console.log(notification)
      const receiverSocketId = onlineUsers.get(followingId);
      if (receiverSocketId) {
        getIO().to(receiverSocketId).emit("new_notification", notification);
      }
    }

    return ok(res, 201, {
      success: true,
      message: "Follow thành công",
    });
  } catch (err) {
    console.error("Lỗi followUser:", err);
    return serverError(res, "Có lỗi xảy ra khi follow");
  }
};

const unFollowUser = async (req, res) => {
  try {
    const followerId = req.user.id;
    const followingId = req.params.id;

    if (!isUUID(followingId)) {
      return badRequest(res, "User ID không hợp lệ");
    }

    if (followerId === followingId) {
      return badRequest(res, "Không thể hủy follow chính mình");
    }

    const unFollowed = await Follow.unfollowUser(followerId, followingId);

    if (!unFollowed) {
      return conflict(res, "Bạn chưa theo dõi người này");
    }
    return ok(res, 200, {
      success: true,
      message: "Hủy theo dõi thành công",
    });
  } catch (err) {
    console.error("Lỗi unFollowUser:", err);
    return serverError(res);
  }
};

module.exports = {
  followUser,
  unFollowUser,
};
