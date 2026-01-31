const { createNotification } = require("../../models/notification.model");

const notifyLikeComment = async ({ commentOwnerId, actorId, commentId, username }) => {
  if (commentOwnerId === actorId) return null;

  return createNotification({
    user_id: commentOwnerId,
    actor_id: actorId,
    type: "like_comment",
    target_id: commentId,
    target_type: "comment",
    content: `${username} đã thích bình luận của bạn`,
  });
};

module.exports = notifyLikeComment;
