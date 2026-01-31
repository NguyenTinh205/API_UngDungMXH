const { Server } = require("socket.io");
const jwt = require("../utils/jwt");

const onlineUsers = new Map();
let io = null;

const initSocket = (server) => {
  if (io) return io;

  io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error("Chưa đăng nhập"));
    }

    try {
      const decoded = jwt.verifyAccessToken(token);
      socket.userId = decoded.id;
      next();
    } catch (err) {
      return next(new Error("Token không hợp lệ hoặc hết hạn"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.userId;
    console.log(userId);
    if (!userId) {
      socket.disconnect(true);
      return;
    }

    onlineUsers.set(userId, socket.id);

    socket.emit("connected", {
      success: true,
      userId,
      message: "Đã kết nối real-time",
    });

    socket.on("disconnect", (reason) => {
      console.log(
        `Socket disconnected: ${socket.id} (${reason}) - User: ${userId}`,
      );

      if (onlineUsers.get(userId) === socket.id) {
        onlineUsers.delete(userId);
        console.log(`User offline: ${userId}`);
      }
    });

    socket.on("error", (error) => {
      console.error("Socket error:", error.message);
    });

    socket.on("join_conversation", (conversationId) => {
      if (!conversationId) return;
      socket.join(`conv:${conversationId}`);
      console.log(`User ${userId} joined conv:${conversationId}`);
    });

    socket.on("leave_conversation", (conversationId) => {
      if (!conversationId) return;
      socket.leave(`conv:${conversationId}`);
    });

    socket.on("typing", ({ conversationId, isTyping }) => {
      if (!conversationId) return;
      socket.to(`conv:${conversationId}`).emit("typing", {
        conversationId,
        userId,
        isTyping: !!isTyping,
      });
    });
  });

  console.log("Socket.IO server đã khởi tạo với JWT auth");
  return io;
};

const getIO = () => {
  if (!io) throw new Error("Socket.IO chưa được khởi tạo!");
  return io;
};

module.exports = {
  onlineUsers,
  getIO,
  initSocket,
};
