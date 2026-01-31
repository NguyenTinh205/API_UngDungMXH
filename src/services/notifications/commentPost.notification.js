const { createNotification } = require("../../models/notification.model");

const notifyCommentPost = async ({ postOwnerId, actorId, postId, username }) => {
  if (postOwnerId === actorId) return null;

  return createNotification({
    user_id: postOwnerId,
    actor_id: actorId,
    type: "comment_post",
    target_id: postId,
    target_type: "post",
    content: `${username} đã bình luận bài viết của bạn`,
  });
};

module.exports = notifyCommentPost;
