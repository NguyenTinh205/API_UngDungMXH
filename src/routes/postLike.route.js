const express = require("express");
const router = express.Router();
const postLikeController = require("../controllers/postLike.controller");
const decodeAccessToken = require("../middlewares/auth.middleware");
router.post("/posts/:postId/like", decodeAccessToken, postLikeController.likePost);
router.delete("/posts/:postId/like", decodeAccessToken, postLikeController.unlikePost);
module.exports = router;