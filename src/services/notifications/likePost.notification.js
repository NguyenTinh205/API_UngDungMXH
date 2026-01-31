const { createNotification } = require("../../models/notification.model");

const notifyLikePost = async ({ postOwnerId, actorId, postId, username }) => {
  if (postOwnerId === actorId) return null; 

  return createNotification({
    user_id: postOwnerId,
    actor_id: actorId,
    type: "like_post",
    target_id: postId,
    target_type: "post",
    content: `${username} đã thích bài viết của bạn`,
  });
};

module.exports = notifyLikePost;
