const User = require("../models/user.model");
const Post = require("../models/posts.model");
const {
  ok,
  badRequest,
  unauthorized,
  notFound,
  conflict,
  serverError,
} = require("../utils/response");
const { isUUID } = require("validator");
const mapPost = require("../utils/mapPost");
const { isLength } = require("validator");
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { username, full_name, gender, avatar, address, phone } = req.body;
    if (username) {
      if (username.length < 6) {
        return badRequest(res, "Tên phải có độ dài lớn 6");
      }
    }
    const existed = await User.checkExistedUsername(userId, username);
    if (existed) {
      return badRequest(res, "Tên đã tồn tại");
    }
    const updatedUser = await User.updateProfile(userId, {
      username,
      full_name,
      gender,
      avatar,
      address,
      phone,
      is_first_login: false,
    });
    if (!updatedUser) {
      return serverError(res, "Cập nhật không thành công");
    }
    return ok(res, 200, { message: "Cập nhật thông tin thành công" });
  } catch (error) {
    return serverError(res);
  }
};

const getProfile = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const paramId = req.params.id;

    if (paramId !== "me" && !isUUID(paramId)) {
      return badRequest(res, "User ID không hợp lệ");
    }

    const profileId = paramId === "me" ? viewerId : paramId;

    const profile = await User.getProfileInfo(profileId, viewerId);
    if (!profile) {
      return notFound(res, "User không tồn tại");
    }
    console.log(profile);
    const { rows, nextCursor } = await Post.getPostsProfile({
      profileId,
      viewerId,
      cursor: null,
      limit: 5,
    });

    const posts = rows.map(mapPost);


    return ok(res, 200, {
      profile,
      posts,
      next_cursor: nextCursor,
    });
  } catch (error) {
    console.log(error);
    return serverError(res);
  }
};

const getPostsProfile = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const paramId = req.params.id;

    if (paramId !== "me" && !isUUID(paramId)) {
      return badRequest(res, "User ID không hợp lệ");
    }

    const profileId = paramId === "me" ? viewerId : paramId;

    const limit = Number(req.query.limit) || 5;
    const cursor = req.query.cursor || null;

    const { rows, nextCursor } = await Post.getPostsProfile({
      profileId,
      viewerId,
      cursor,
      limit,
    });

    const posts = rows.map(mapPost);

    return ok(res, 200, {
      posts,
      next_cursor: nextCursor,
    });
  } catch (error) {
    console.log(error);
    return serverError(res);
  }
};
const getFollowers = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const profileId = req.params.id;

    if (!isUUID(profileId)) {
      return badRequest(res, "User ID không hợp lệ");
    }

    const is_owner = profileId === viewerId;

    const limit = Number(req.query.limit) || 5;
    const cursor = req.query.cursor || null;

    const { rows, nextCursor } = await User.getFollowers(
      profileId,
      limit,
      cursor
    );

    return ok(res, 200, {
      success: true,
      is_owner,
      follower: rows,
      next_cursor: nextCursor,
    });
  } catch (error) {
    console.log(error);
    return serverError(res);
  }
};
const getFollowing = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const profileId = req.params.id;

    if (!isUUID(profileId)) {
      return badRequest(res, "User ID không hợp lệ");
    }

    const is_owner = profileId === viewerId;

    const limit = Number(req.query.limit) || 5;
    const cursor = req.query.cursor || null;

    const { rows, nextCursor } = await User.getFollowing(
      profileId,
      limit,
      cursor
    );

    return ok(res, 200, {
      success: true,
      is_owner,
      following: rows,
      next_cursor: nextCursor,
    });
  } catch (error) {
    console.log(error);
    return serverError(res);
  }
};
const findUserByUsername = async (req, res) => {
  try {
    const viewerId = req.user.id;
    const username = req.query.username;

    if (!username) {
      return res.status(400).json({
        success: false,
        message: "Thiếu username",
      });
    }

    if (!isLength(username, { min: 1, max: 50 })) {
      return res.status(400).json({
        success: false,
        message: "Username không hợp lệ",
      });
    }

    const users = await User.findUserByUsername(viewerId, username);

    if (!users) {
      return notFound(res, `không tìm thấy người dùng có tên ${username}`);
    }

    return res.json({
      success: true,
      data: users,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Search user failed",
    });
  }
};
const getUserDetails = async (req, res) => {
  try {
    const userId = req.user.id;
    const viewerId = req.params.id;
    const isOwner = userId === viewerId;
    if (!viewerId || !isUUID(viewerId)) {
      return badRequest(res, "ID không hợp lệ");
    }
    const user = await User.getUserDetails(userId);
    if (!user) {
      return notFound(res, "User không tồn tại");
    }
    return ok(res, 200, {
      is_owner: isOwner,
      user: user,
    });
  } catch (err) {
    return serverError(res);
  }
};
const getUsersOnline = async (req, res) => {
  try {
    const viewerId = req.user.id;

    const usersOnline = await User.getUsersOnline(viewerId);


    return ok(res, 200, {
      user:usersOnline
    });
  } catch (err) {
    console.error(err);
    return serverError(res);
  }
};
module.exports = {
  updateProfile,
  getProfile,
  getPostsProfile,
  getFollowers,
  getFollowing,
  findUserByUsername,
  getUserDetails,
  getUsersOnline
};
