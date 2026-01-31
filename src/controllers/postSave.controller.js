const postSave = require("../models/postSave.model.js");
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
const savePost = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;

    if (!postId || !isUUID(postId)) {
      return badRequest(res, "postId không hợp lệ");
    }

    const post = await Post.findPostById(postId);
    if (!post) {
      return notFound(res, "Post không tồn tại");
    }

    const saved = await postSave.savePost(userId, postId);

    if (!saved) {
      return conflict(res, "Bạn đã lưu bài viết này rồi");
    }

    return ok(res, 201, {
      success: true,
      message: "Đã lưu bài viết",
    });
  } catch (err) {
    console.error(err);
    return serverError(res);
  }
};

const unSavePost = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;

    if (!postId || !isUUID(postId)) {
      return badRequest(res, "postId không hợp lệ");
    }

    const removed = await postSave.unSavePost(userId, postId);

    if (!removed) {
      return notFound(res, "Bài viết chưa được lưu");
    }

    return ok(res, 200, {
      success: true,
      message: "Đã bỏ lưu bài viết",
    });
  } catch (err) {
    console.error(err);
    return serverError(res);
  }
};

module.exports = {
  savePost,
  unSavePost,
};
