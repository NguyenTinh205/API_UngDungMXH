const mapPost = (row) => {
  const post = {
    id: row.post_id,
    content: row.post_content,
    media: row.post_media,
    privacy: row.post_privacy,
    like_count: row.like_count,
    comment_count: row.comment_count,
    created_at: row.created_at,
    is_liked: row.is_liked,
    is_saved: row.is_saved,
    is_owner: row.is_owner,
    allowed_to_share: row.allowed_to_share,
    user: {
      id: row.user_id,
      username: row.user_username,
      avatar: row.user_avatar,
    },

    shared_post: null,
  };

  if (row.original_post_id) {
    post.shared_post = {
      id: row.original_post_id,
      content: row.original_content,
      media: row.original_media,
      create_at: row.original_created_at,
      user: {
        id: row.original_user_id,
        username: row.original_user_username,
        avatar: row.original_user_avatar,
      },
    };
  }

  return post;
};

module.exports = mapPost;
