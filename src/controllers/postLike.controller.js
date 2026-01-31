const postLike = require("../models/postLike.model");
const Post = require("../models/posts.model.js");
const notifyLike = require("../services/notifications/likePost.notification.js");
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
const likePost = async (req, res) => {
  try {
    const userId = req.user.id;
    const displayName = req.user.username || req.user.fullname || "Ai đó";
    const postId = req.params.postId;
    console.log(req.user.username)
    if (!postId) {
      return badRequest(res, "Thiếu postId");
    }

    if (!isUUID(postId)) {
      return badRequest(res, "postId không hợp lệ");
    }

    const post = await Post.findPostById(postId);

    if (!post) {
      return notFound(res, "Post không tồn tại");
    }

    const postOwnerId = post.user_id;

    const liked = await postLike.likePost(userId, postId);

    if (!liked) {
      return conflict(res, "Bạn đã like bài viết này rồi");
    }

    if (postOwnerId !== userId) {
      const notification = await notifyLike({
        postOwnerId: postOwnerId,
        actorId: userId,
        postId: postId,
        username: displayName,
      });

      if (notification) {
        const receiverSocketId = onlineUsers.get(postOwnerId);
        if (receiverSocketId) {
          getIO().to(receiverSocketId).emit("new_notification", notification);
        }
      }
    }

    return ok(res, 201, {
      success: true,
      message: "Bạn đã like thành công",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Like post failed" });
  }
};

const unlikePost = async (req, res) => {
  try {
    const userId = req.user.id;
    const postId = req.params.postId;

    if (!postId) {
      return res.status(400).json({ message: "Thiếu postId" });
    }

    if (!isUUID(postId)) {
      return res.status(400).json({ message: "postId không hợp lệ" });
    }

    const unLiked = await postLike.unlikePost(userId, postId);

    if (!unLiked) {
      return notFound(res, "Bạn chưa like bài viết này");
    }

    return ok(res, 201, {
      success: true,
      message: "Bạn đã bỏ like thành công",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Unlike post failed" });
  }
};
module.exports = {
  likePost,
  unlikePost,
};
