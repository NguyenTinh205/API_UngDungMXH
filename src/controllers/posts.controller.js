const Post = require("../models/posts.model");
const notifySharePost = require("../services/notifications/sharePost.notification");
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
const mapPost = require("../utils/mapPost");
const createPost = async (req, res) => {
  const userId = req.user.id;
  const { content, media, privacy } = req.body;

  try {
    if (content.trim() === "" && (!media || media.length === 0)) {
      return res.status(400).json({
        message: "Post phải có nội dung hoặc ít nhất một ảnh/video",
      });
    }
    if (media !== undefined) {
      if (!Array.isArray(media)) {
        return res.status(400).json({
          success: true,
          message: "Media phải là mảng JSON",
        });
      }

      for (const item of media) {
        if (!item.type || !item.url) {
          return res.status(400).json({
            success: true,
            message: "Media phải có type và url",
          });
        }

        if (!["image", "video"].includes(item.type)) {
          return res.status(400).json({
            success: true,
            message: "Media type không hợp lệ",
          });
        }
      }
    }
    await Post.createPost({ userId, content, media, privacy });
    res.status(200).json({
      success: true,
      message: "Created post success",
    });
  } catch (error) {
    console.error("createPost error:", error);
    res.status(500).json({
      success: true,
      message: "Internal server error",
    });
  }
};
const sharePost = async (req, res) => {
  try {
    const userId = req.user.id;
    const username = req.user.username || req.user.fullname || "Ai đó";
    const postId = req.params.postId;
    const { content, privacy = "public" } = req.body;

    if (!postId || !isUUID(postId)) {
      return res.status(400).json({ message: "postId không hợp lệ" });
    }

    const originalPost = await Post.findPostById(postId);

    if (!originalPost) {
      return res.status(404).json({ message: "Bài viết không tồn tại" });
    }

    if (originalPost.status !== "active") {
      return res.status(403).json({ message: "Không thể share bài viết này" });
    }

    if (originalPost.user_id === userId) {
      return res.status(400).json({
        message: "Bạn không thể chia sẻ bài viết của chính mình",
      });
    }
    if (originalPost.privacy !== "public") {
      return res.status(403).json({
        message: "Không có quyền share bài viết này",
      });
    }

    const rootPostId = originalPost.original_post_id
      ? originalPost.original_post_id
      : originalPost.id;

    const sharedPost = await Post.sharePost({
      userId,
      originalPostId: rootPostId,
      content,
      privacy,
    });

    const notification = await notifySharePost({
      postOwnerId: originalPost.user_id,
      actorId: userId,
      postId: sharedPost.id,
      username,
    });

    if (notification) {
      const socketId = onlineUsers.get(originalPost.user_id);
      if (socketId) {
        getIO().to(socketId).emit("new_notification", notification);
      }
    }

    return res.status(201).json({
      success: true,
      post: sharedPost,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Share post failed" });
  }
};
const getPostFeed = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const limit = Number(req.query.limit) || 5;
    const cursor = req.query.cursor || null;
    const { rows, nextCursor } = await Post.getPostFeed({
      viewerId,
      cursor,
      limit,
    });
    return ok(res, 200, {
      posts: rows.map(mapPost),
      next_cursor: nextCursor,
    });
  } catch (err) {
    return serverError(res);
  }
};
const deletePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const userId = req.user.id;

    const post = await Post.findPostById(postId);
    if (!post) {
      return notFound(res, "Post không tồn tại");
    }

    if (post.status === "deleted") {
      return conflict(res, "Post đã bị xóa trước đó");
    }

    if (post.user_id !== userId) {
      return unauthorized(res, "Không có quyền xóa post này");
    }

    const deleted = await Post.deletePost(postId);

    if (!deleted) {
      return conflict(res, "Post đã bị xóa trước đó");
    }

    return ok(res, 200, {
      success: true,
      message: "Đã xóa bài viết",
    });
  } catch (err) {
    console.error(err);
    return serverError(res);
  }
};

const updatePostPrivacy = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;
    const { privacy } = req.body;

    if (!postId || !isUUID(postId)) {
      return badRequest(res, "postId không hợp lệ");
    }

    if (!["public", "followers", "private"].includes(privacy)) {
      return badRequest(res, "privacy không hợp lệ");
    }

    const updated = await Post.updatePostPrivacy({
      postId,
      userId,
      privacy,
    });

    if (!updated) {
      return notFound(res, "Post không tồn tại hoặc bạn không có quyền");
    }

    return ok(res, 200, {
      success: true,
      message: "Cập nhật quyền riêng tư thành công",
      data: updated,
    });
  } catch (err) {
    console.error("updatePostPrivacy error:", err);
    return serverError(res);
  }
};
const getPostSave = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const limit = Number(req.query.limit) || 5;
    const cursor = req.query.cursor || null;
    const { rows, nextCursor } = await Post.getPostSave({
      viewerId,
      cursor,
      limit,
    });
    return ok(res, 200, {
      posts: rows.map(mapPost),
      next_cursor: nextCursor,
    });
  } catch (err) {
    console.log(err);
    return serverError(res);
  }
};
const searchPosts = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const { q, limit = 5, cursor } = req.query;

    if (!q || q.trim() === "") {
      return badRequest(res, "Từ khóa tìm kiếm không được để trống");
    }

    const { rows, nextCursor } = await Post.searchPostsByContent({
      viewerId,
      keyword: q.trim(),
      limit: Number(limit),
      cursor: cursor || null,
    });

    return ok(res, 200, {
      posts: rows.map(mapPost),
      next_cursor: nextCursor,
    });
  } catch (err) {
    console.error("searchPosts error:", err);
    return serverError(res);
  }
};
const getPostById = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const { postId } = req.params;

    if (!postId || !isUUID(postId)) {
      return badRequest(res, "postId không hợp lệ");
    }

    const post = await Post.getPostById({
      viewerId,
      postId,
    });

    if (!post) {
      return notFound(res, "Post không tồn tại hoặc bạn không có quyền xem");
    }

    return ok(res, 200, {
      post: mapPost(post),
    });
  } catch (err) {
    console.error("getPostById error:", err);
    return serverError(res);
  }
};

module.exports = {
  createPost,
  sharePost,
  getPostFeed,
  deletePost,
  updatePostPrivacy,
  getPostSave,
  searchPosts,
  getPostById
};
