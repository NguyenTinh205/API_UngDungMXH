const commentLike = require("../models/commentLike.model.js");
const Comment = require("../models/comment.model.js");
const notifyCommentLike = require("../services/notifications/likeComment.notification.js");
const { getIO, onlineUsers } = require("../socket/index.js");
const { isUUID } = require("validator");
const {
  ok,
  badRequest,
  unauthorized,
  notFound,
  conflict,
  serverError,
} = require("../utils/response");

const likeComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const displayName = req.user.username || req.user.fullname || "Ai đó";
    const commentId = req.params.commentId;
    if (!commentId || !isUUID(commentId)) {
      return badRequest(res, "CommentId không hợp lệ");
    }
    const comment = await Comment.findCommentById(commentId);
    if (!comment) {
      return notFound(res, "CommentId không tồn tại");
    }

    const liked = await commentLike.likeComment(commentId, userId);
    if (!liked) {
      return conflict(res, "Bạn đã liked comment này rồi");
    }
    const isOwner = comment.user_id;
    if (isOwner !== userId) {
      const notification = await notifyCommentLike({
        commentOwnerId: isOwner,
        actorId: userId,
        commentId: commentId,
        username: displayName,
      });
      if (notification) {
        const receiverSocketId = onlineUsers.get(isOwner);
        if (receiverSocketId) {
          getIO().to(receiverSocketId).emit("new_notification", notification);
        }
      }
    }
    return ok(res, 201, {
      success: true,
      message: "Bạn đã liked comment thành công",
    });
  } catch (err) {
    console.log(err);
    return serverError(res);
  }
};
const unLikeComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const commentId = req.params.commentId;
    if (!commentId || !isUUID(commentId)) {
      return badRequest(res, "CommentId không hợp lệ");
    }
    const comment = await Comment.findCommentById(commentId);
    if (!comment) {
      return notFound(res, "CommentId không tồn tại");
    }

    const liked = await commentLike.unLikeComment(commentId, userId);
    if (!liked) {
      return conflict(res, "Bạn chưa liked comment này");
    }

    return ok(res, 201, {
      success: true,
      message: "Bạn hủy liked comment thành công",
    });
  } catch (err) {
    console.log(err);
    return serverError(res);
  }
};
module.exports = {
  likeComment,
  unLikeComment,
};
