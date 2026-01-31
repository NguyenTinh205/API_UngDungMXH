const postComments = require("../models/comment.model.js");
const Post = require("../models/posts.model.js");
const { isUUID } = require("validator");
const {
  ok,
  badRequest,
  unauthorized,
  notFound,
  conflict,
  serverError,
} = require("../utils/response");
const notifyComment = require("../services/notifications/commentPost.notification");
const notifyReplyComment = require("../services/notifications/replyComment.notification.js");
const { getIO, onlineUsers } = require("../socket/index.js");
const mapComment = require("../utils/mapComment.js");
const commentPost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { content } = req.body;
    const userId = req.user.id;
    const displayName = req.user.username || req.user.fullname || "Ai đó";

    if (!postId || !isUUID(postId)) {
      return badRequest(res, "PostID không hợp lệ");
    }

    if (!content || !content.trim()) {
      return badRequest(res, "Comment phải có nội dung");
    }

    const post = await Post.findPostById(postId);

    if (!post) {
      return notFound(res, "Post không tồn tại");
    }

    const postOwnerId = post.user_id;

    const comment = await postComments.createComment({
      postId,
      userId,
      content,
    });

    if (userId !== postOwnerId) {
      const notification = await notifyComment({
        postOwnerId: postOwnerId,
        actorId: userId,
        postId: postId,
        username: displayName,
      });
      if (notification) {
        const socketId = onlineUsers.get(postOwnerId);
        if (socketId) {
          getIO().to(socketId).emit("new_notification", notification);
        }
      }
    }
    return ok(res, 201, {
      id: comment.id,
      post_id: comment.post_id,
      content: comment.content,
      parent_id: comment.parent_id,
      reply_to_user_id: comment.reply_to_user_id,
      like_count: comment.like_count,
      reply_count: comment.reply_count,
      is_deleted: comment.is_deleted,
      created_at: comment.created_at,
      user: {
        id: userId,
        fullname: req.user.fullname,
        username: req.user.username,
        avatar: req.user.avatar,
      },
    });
  } catch (err) {
    console.error("commentPost error:", err);
    return serverError(res);
  }
};
const replyComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const { content, replyToUsername } = req.body;

    const userId = req.user.id;
    const displayName = req.user.username || req.user.fullname || "Ai đó";

    if (!postId || !isUUID(postId) || !isUUID(commentId)) {
      return badRequest(res, "ID không hợp lệ");
    }

    if (!content || !content.trim()) {
      return badRequest(res, "Reply phải có nội dung");
    }

    const currentComment = await postComments.findCommentById(commentId);
    if (!currentComment) {
      return notFound(res, "Comment không tồn tại");
    }

    const parentId = currentComment.parent_id || currentComment.id;

    const replyToUserId =
      currentComment.parent_id !== null ? currentComment.user_id : null;

    const reply = await postComments.createReplyComment({
      postId,
      userId,
      parentId,
      replyToUserId,
      content,
    });

    let notifyUserId = null;

    if (currentComment.user_id !== userId) {
      notifyUserId = currentComment.user_id;
    }

    if (notifyUserId) {
      const notification = await notifyReplyComment({
        commentOwnerId: notifyUserId,
        actorId: userId,
        commentId: parentId,
        username: displayName,
      });

      if (notification) {
        const socketId = onlineUsers.get(notifyUserId);
        if (socketId) {
          getIO().to(socketId).emit("new_notification", notification);
        }
      }
    }

    return ok(res, 201, {
      id: reply.id,
      post_id: reply.post_id,
      parent_id: reply.parent_id,
      content: reply.content,
      reply_to_user_id: reply.reply_to_user_id,
      reply_to_username: replyToUsername || null,
      created_at: reply.created_at,
      user: {
        id: userId,
        fullname: req.user.fullname,
        username: req.user.username,
        avatar: req.user.avatar,
      },
    });
  } catch (err) {
    console.error("replyComment error:", err);
    return serverError(res);
  }
};

const getParentComments = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;
    const { limit = 10, cursor } = req.query;

    if (!postId || !isUUID(postId)) {
      return badRequest(res, "PostID không hợp lệ");
    }

    const post = await Post.findPostById(postId);
    if (!post) {
      return notFound(res, "Post không tồn tại");
    }

    const { comments, nextCursorTime } = await postComments.getParentComments({
      postId,
      userId,
      cursorTime: cursor,
      limit: Number(limit),
    });
    return ok(res, 200, {
      comments: comments.map(mapComment),
      nextCursor: nextCursorTime,
    });
  } catch (err) {
    console.error("getParentComments error:", err);
    return serverError(res);
  }
};
const getReplyComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId, commentId } = req.params;
    const { limit = 5, cursor } = req.query;

    if (!isUUID(postId) || !isUUID(commentId)) {
      return badRequest(res, "ID không hợp lệ");
    }

    const parentComment = await postComments.findCommentById(commentId);
    if (!parentComment || parentComment.is_deleted) {
      return notFound(res, "Comment không tồn tại");
    }

    const { replies, nextCursorTime } = await postComments.getReplyComments({
      parentId: commentId,
      userId,
      cursorTime: cursor,
      limit: Number(limit),
    });

    return ok(res, 200, {
      comments: replies.map(mapComment),
      nextCursor: nextCursorTime,
    });
  } catch (err) {
    console.error("getReplyComment error:", err);
    return serverError(res);
  }
};
const deleteComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const { commentId } = req.params;

    if (!commentId || !isUUID(commentId)) {
      return badRequest(res, "CommentID không hợp lệ");
    }

    const comment = await postComments.findCommentById(commentId);
    if (!comment) {
      return notFound(res, "Comment không tồn tại");
    }

    if (comment.user_id !== userId) {
      return unauthorized(res, "Bạn không có quyền xóa comment này");
    }

    const deletedComment = await postComments.deleteComment({
      commentId,
      userId,
    });

    if (!deletedComment) {
      return conflict(res, "Comment đã bị xóa trước đó");
    }

    return ok(res, 200, {
      message: "Xóa comment thành công",
      comment_id: deletedComment.id,
    });
  } catch (err) {
    console.error("deleteComment error:", err);
    return serverError(res);
  }
};

module.exports = {
  commentPost,
  replyComment,
  getParentComments,
  getReplyComment,
  deleteComment,
};
