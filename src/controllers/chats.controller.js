const { isUUID } = require("validator");

const Chat = require("../models/chat.model");
const Follow = require("../models/follows.model");
const { getIO, onlineUsers } = require("../socket/index");
const {
  ok,
  badRequest,
  unauthorized,
  notFound,
  serverError,
} = require("../utils/response");

const getMyChats = async (req, res) => {
  try {
    const meId = req.user.id;
    const limit = Math.min(parseInt(req.query.limit || "20", 10), 50);
    const cursor = req.query.cursor || null;

    const { rows, nextCursor } = await Chat.listConversations(
      meId,
      limit,
      cursor,
    );
    return ok(res, 200, { items: rows, nextCursor });
  } catch (err) {
    console.error("getMyChats error:", err);
    return serverError(res);
  }
};

const openDirectChat = async (req, res) => {
  try {
    const meId = req.user.id;
    const { otherUserId } = req.body;

    if (!otherUserId || !isUUID(otherUserId)) {
      return badRequest(res, "otherUserId không hợp lệ");
    }
    if (meId === otherUserId) {
      return badRequest(res, "Không thể chat với chính mình");
    }

    const canChat = await Follow.isFollowing(meId, otherUserId);
    if (!canChat) {
      return res.status(403).json({
        success: false,
        message: "Bạn cần theo dõi người này để nhắn tin",
      });
    }

    const conversationId = await Chat.getOrCreateDirectConversation(
      meId,
      otherUserId,
    );
    return ok(res, 200, { conversationId });
  } catch (err) {
    console.error("openDirectChat error:", err);
    return serverError(res);
  }
};

const createGroupChat = async (req, res) => {
  try {
    const meId = req.user.id;
    const { title, memberIds } = req.body;

    if (!title || !title.trim()) {
      return badRequest(res, "title không được để trống");
    }

    const ids = Array.isArray(memberIds) ? memberIds : [];
    for (const id of ids) {
      if (!isUUID(id))
        return badRequest(res, "memberIds có phần tử không hợp lệ");
    }

    const conversationId = await Chat.createGroupConversation(
      meId,
      title.trim(),
      ids,
    );
    return ok(res, 201, { conversationId });
  } catch (err) {
    console.error("createGroupChat error:", err);
    return serverError(res);
  }
};

const getMessages = async (req, res) => {
  try {
    const meId = req.user.id;
    const { conversationId } = req.params;
    const limit = Math.min(parseInt(req.query.limit || "30", 10), 50);
    const cursor = req.query.cursor || null;

    if (!isUUID(conversationId))
      return badRequest(res, "conversationId không hợp lệ");

    const member = await Chat.isMember(conversationId, meId);
    if (!member)
      return unauthorized(res, "Bạn không có quyền xem cuộc trò chuyện này");

    const { rows, nextCursor } = await Chat.listMessages(
      conversationId,
      limit,
      cursor,
    );
    return ok(res, 200, { items: rows, nextCursor });
  } catch (err) {
    console.error("getMessages error:", err);
    return serverError(res);
  }
};

const sendMessage = async (req, res) => {
  try {
    const meId = req.user.id;
    const { conversationId } = req.params;
    const { content, replyToId = null } = req.body;

    if (!isUUID(conversationId))
      return badRequest(res, "conversationId không hợp lệ");
    if (!content || !String(content).trim())
      return badRequest(res, "content không được để trống");

    const member = await Chat.isMember(conversationId, meId);
    if (!member)
      return unauthorized(
        res,
        "Bạn không có quyền nhắn trong cuộc trò chuyện này",
      );

    const conv = await Chat.getConversationById(conversationId);
    if (!conv) return notFound(res, "Không tìm thấy cuộc trò chuyện");

    if (conv.type === "direct") {
      const otherId = Chat.getOtherUserIdInDirect(conv, meId);
      if (!otherId)
        return unauthorized(res, "Bạn không thuộc cuộc trò chuyện này");

      const canChat = await Follow.isFollowing(meId, otherId);
      if (!canChat) {
        return res.status(403).json({
          success: false,
          message: "Bạn cần theo dõi người này để nhắn tin",
        });
      }
    }

    if (replyToId) {
      if (!isUUID(replyToId)) return badRequest(res, "replyToId không hợp lệ");
      const valid = await Chat.isReplyValid(conversationId, replyToId);
      if (!valid)
        return badRequest(res, "replyToId không thuộc cuộc trò chuyện này");
    }

    const msg = await Chat.sendMessage(
      conversationId,
      meId,
      String(content).trim(),
      replyToId,
    );
    getIO().to(`conv:${conversationId}`).emit("new_message", msg);
    return ok(res, 201, { message: "Sent", data: msg });
  } catch (err) {
    console.error("sendMessage error:", err);
    return serverError(res);
  }
};

const markAsRead = async (req, res) => {
  try {
    const meId = req.user.id;
    const { conversationId } = req.params;

    if (!isUUID(conversationId))
      return badRequest(res, "conversationId không hợp lệ");

    const member = await Chat.isMember(conversationId, meId);
    if (!member) return unauthorized(res, "Bạn không có quyền");

    const result = await Chat.markRead(conversationId, meId);
    return ok(res, 200, { last_read_at: result?.last_read_at || null });
  } catch (err) {
    console.error("markAsRead error:", err);
    return serverError(res);
  }
};
const leaveConversation = async (req, res) => {
  try {
    const meId = req.user.id;
    const { conversationId } = req.params;

    if (!isUUID(conversationId))
      return badRequest(res, "conversationId không hợp lệ");

    const result = await Chat.leaveConversation(conversationId, meId);

    const io = getIO();

    const mySocketId = onlineUsers.get(meId);
    if (mySocketId) {
      io.to(mySocketId).socketsLeave(`conv:${conversationId}`);
      io.to(mySocketId).emit("left_conversation", { conversationId });
    }

    if (result === "GROUP_DELETED") {
      io.to(`conv:${conversationId}`).emit("conversation_deleted", {
        conversationId,
      });
      return ok(res, 200, {
        message: "Nhóm đã bị xoá do không còn thành viên",
      });
    }

    io.to(`conv:${conversationId}`).emit("member_left", {
      conversationId,
      userId: meId,
    });

    return ok(res, 200, { message: "Đã rời nhóm" });
  } catch (err) {
    console.error("leaveConversation error:", err);
    return serverError(res);
  }
};

const addMember = async (req, res) => {
  try {
    const meId = req.user.id;
    const { conversationId } = req.params;
    const { memberIds } = req.body;

    if (!isUUID(conversationId))
      return badRequest(res, "conversationId không hợp lệ");

    if (!Array.isArray(memberIds) || !memberIds.length)
      return badRequest(res, "memberIds không hợp lệ");

    const result = await Chat.addMember(conversationId, meId, memberIds);

    return ok(res, 200, {
      message:
        result.addedMembers.length > 0
          ? "Đã thêm thành viên"
          : "Không có thành viên mới được thêm",
      conversationId: result.conversationId,
      members: result.addedMembers,
      addedCount: result.addedMembers.length,
    });
  } catch (err) {
    console.error("addMember error:", err);

    if (err.message === "NO_PERMISSION")
      return forbidden(res, "Bạn không có quyền thêm thành viên");

    if (err.message === "CONVERSATION_NOT_FOUND")
      return notFound(res, "Cuộc trò chuyện không tồn tại");

    return serverError(res);
  }
};

const removeMember = async (req, res) => {
  try {
    const meId = req.user.id;
    const { conversationId, userId } = req.params;

    if (!isUUID(conversationId) || !isUUID(userId))
      return badRequest(res, "ID không hợp lệ");

    await Chat.removeMember(conversationId, meId, userId);

    const io = getIO();
    const targetSocketId = onlineUsers.get(userId);

    if (targetSocketId) {
      io.to(targetSocketId).socketsLeave(`conv:${conversationId}`);
      io.to(targetSocketId).emit("kicked_from_conversation", {
        conversationId,
      });
    }

    io.to(`conv:${conversationId}`).emit("member_removed", {
      conversationId,
      userId,
    });

    return ok(res, 200, { message: "Đã xóa thành viên" });
  } catch (e) {
    console.error("removeMember error:", e);
    return serverError(res);
  }
};
const updateConversation = async (req, res) => {
  try {
    const meId = req.user.id;
    const { conversationId } = req.params;
    const { title, avatar } = req.body;

    if (!isUUID(conversationId))
      return badRequest(res, "conversationId không hợp lệ");

    await Chat.updateConversation(conversationId, meId, { title, avatar });

    return ok(res, 200, { message: "Cập nhật thành công" });
  } catch (err) {
    console.error("updateConversation error:", err);
    return serverError(res);
  }
};
const getConversationDetails = async (req, res) => {
  try {
    const meId = req.user.id;
    const { conversationId } = req.params;

    if (!isUUID(conversationId))
      return badRequest(res, "conversationId không hợp lệ");

    const isMember = await Chat.isMember(conversationId, meId);
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: "Bạn không phải thành viên của nhóm này",
      });
    }

    const conversation = await Chat.getConversationById(conversationId);
    if (!conversation) {
      return notFound(res, "Không tìm thấy cuộc trò chuyện");
    }

    const members = await Chat.getMembers(conversationId);

    return ok(res, 200, {
      group: {
        id: conversation.id,
        type: conversation.type,
        title: conversation.title,
        avatar_url: conversation.avatar_url,
        created_by: conversation.created_by,
        created_at: conversation.created_at,
        members: members,
      },
    });
  } catch (err) {
    console.error("getConversationDetails error:", err);
    return serverError(res);
  }
};
module.exports = {
  getMyChats,
  openDirectChat,
  createGroupChat,
  getMessages,
  sendMessage,
  markAsRead,
  leaveConversation,
  addMember,
  removeMember,
  updateConversation,
  getConversationDetails,
};
