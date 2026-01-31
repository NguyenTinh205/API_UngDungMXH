const { createNotification } = require("../../models/notification.model");

const notifySharePost = async ({ postOwnerId, actorId, postId, username }) => {
  if (postOwnerId === actorId) return null;

  return createNotification({
    user_id: postOwnerId,
    actor_id: actorId,
    type: "share_post",
    target_id: postId,
    target_type: "post",
    content: `${username} đã chia sẻ bài viết của bạn`,
  });
};

module.exports = notifySharePost;
