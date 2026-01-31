const mapNotification = (row) => {
  if (!row) return null;

  return {
    id: row.id,
    type: row.type,
    content: row.content,
    target_id: row.target_id,
    target_type: row.target_type,
    is_read: row.is_read,
    created_at: row.created_at,

    users: {
      id: row.actor_id,
      username: row.actor_username,
      full_name: row.actor_full_name,
      avatar: row.actor_avatar,
    },
  };
};

module.exports = mapNotification;
