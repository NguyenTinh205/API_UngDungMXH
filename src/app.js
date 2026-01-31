const express = require("express");
require("dotenv").config();

const authRoute = require("./routes/auth.route");
const usersRoute = require("./routes/users.route");
const postsRoute = require("./routes/posts.route");
const followsRoute = require("./routes/follows.route");
const postLikeRoute = require("./routes/postLike.route");
const postSaveRoute = require("./routes/postSave.route");
const commentLikeRoute = require("./routes/commentLike.route");
const postCommentRoute = require("./routes/postComment.route");
const notificationRoute = require("./routes/notification.route");
const chatsRoute = require("./routes/chats.route");
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", authRoute);
app.use("/api", usersRoute);
app.use("/api", postsRoute);
app.use("/api", followsRoute);
app.use("/api", postLikeRoute);
app.use("/api", postCommentRoute);
app.use("/api", commentLikeRoute);
app.use("/api", postSaveRoute);
app.use("/api", notificationRoute);
app.use("/api", chatsRoute);
module.exports = app;
