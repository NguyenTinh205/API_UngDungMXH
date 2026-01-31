const mapComment = (row) => ({
  id: row.reply_id || row.comment_id || row.id,
  content: row.content,

  parent_id: row.parent_id || null,

  reply_to_user_id: row.reply_to_user_id || null,
  reply_to_username: row.reply_to_username || null,

  like_count: row.like_count,
  reply_count: row.reply_count ?? undefined,

  is_liked: row.is_liked,
  is_owner: row.is_owner,

  created_at: row.created_at,

  user: {
    id: row.user_id,
    username: row.username,
    full_name: row.full_name,
    avatar: row.avatar,
  },
});

module.exports = mapComment;
