const express = require("express");
const router = express.Router();
const followController = require("../controllers/follows.controller");
const decodeAccessToken = require("../middlewares/auth.middleware");
router.post("/users/:id/follow", decodeAccessToken, followController.followUser);
router.delete("/users/:id/follow", decodeAccessToken, followController.unFollowUser);
module.exports = router;