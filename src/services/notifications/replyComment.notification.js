const { createNotification } = require("../../models/notification.model");

const notifyReplyComment = async ({ commentOwnerId, actorId, commentId, username }) => {
  if (commentOwnerId === actorId) return null;

  return createNotification({
    user_id: commentOwnerId,
    actor_id: actorId,
    type: "reply_comment",
    target_id: commentId,
    target_type: "comment",
    content: `${username} đã trả lời bình luận của bạn`,
  });
};

module.exports = notifyReplyComment;
