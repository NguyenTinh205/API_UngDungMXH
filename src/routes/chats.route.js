const express = require("express");
const router = express.Router();

const chatsController = require("../controllers/chats.controller");
const decodeAccessToken = require("../middlewares/auth.middleware");
router.use((req, res, next) => {
  console.log("HIT CHAT ROUTE:", req.method, req.originalUrl);
  next();
});
// Conversations
router.get("/chats", decodeAccessToken, chatsController.getMyChats);
router.post("/chats/direct", decodeAccessToken, chatsController.openDirectChat);
router.post("/chats/group", decodeAccessToken, chatsController.createGroupChat);
router.patch(
  "/chats/:conversationId",
  decodeAccessToken,
  chatsController.updateConversation,
);
// Messages
router.get(
  "/chats/:conversationId/messages",
  decodeAccessToken,
  chatsController.getMessages,
);

router.post(
  "/chats/:conversationId/messages",
  decodeAccessToken,
  chatsController.sendMessage,
);

router.post(
  "/chats/:conversationId/read",
  decodeAccessToken,
  chatsController.markAsRead,
);

router.post(
  "/chats/:conversationId/members",
  decodeAccessToken,
  chatsController.addMember,
);
router.get(
  "/chats/:conversationId",
  decodeAccessToken,
  chatsController.getConversationDetails,
);

router.get(
  "/chats/:conversationId/members",
  decodeAccessToken,
  chatsController.addMember,
);
router.delete(
  "/chats/:conversationId/members/:userId",
  decodeAccessToken,
  chatsController.removeMember,
);

router.post(
  "/chats/:conversationId/leave",
  decodeAccessToken,
  chatsController.leaveConversation,
);
module.exports = router;
