const express = require("express");
const router = express.Router();
const postSaveController = require("../controllers/postSave.controller");
const decodeAccessToken = require("../middlewares/auth.middleware");
router.post("/posts/:postId/save", decodeAccessToken, postSaveController.savePost);
router.delete("/posts/:postId/save", decodeAccessToken, postSaveController.unSavePost);
module.exports = router;