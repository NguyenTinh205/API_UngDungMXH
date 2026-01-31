const { createNotification } = require("../../models/notification.model");

const notifyFollow = async ({ userId, actorId, username }) => {
  if (userId === actorId) return null;

  return createNotification({
    user_id: userId,
    actor_id: actorId,
    type: "follow",
    target_id: actorId,
    target_type: "user",
    content: `${username} đã bắt đầu theo dõi bạn`,
  });
};

module.exports = notifyFollow;
