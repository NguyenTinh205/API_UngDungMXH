const express = require("express");
const router = express.Router();
const commentLikeController = require("../controllers/commentLike.controller");
const decodeAccessToken = require("../middlewares/auth.middleware");
router.post("/comments/:commentId/like", decodeAccessToken, commentLikeController.likeComment);
router.delete("/comments/:commentId/like", decodeAccessToken, commentLikeController.unLikeComment);
module.exports = router;