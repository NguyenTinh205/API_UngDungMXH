const db = require("../config/database");


const likePost = async (userId, postId) => {
  const result = await db.query(
    `
    INSERT INTO post_likes (post_id, user_id)
    VALUES ($1, $2)
    ON CONFLICT DO NOTHING
    RETURNING *
    `,
    [postId, userId]
  );

  return result.rows[0] || null;
};

const unlikePost = async (userId, postId) => {
  const result = await db.query(
    `
    DELETE FROM post_likes
    WHERE post_id = $1
      AND user_id = $2
    RETURNING *
    `,
    [postId, userId]
  );

  return result.rows[0] || null;
};

const isPostLiked = async (userId, postId) => {
  const result = await db.query(
    `
    SELECT 1
    FROM post_likes
    WHERE post_id = $1
      AND user_id = $2
    `,
    [postId, userId]
  );

  return result.rowCount > 0;
};

module.exports = {
  likePost,
  unlikePost,
  isPostLiked,
};
