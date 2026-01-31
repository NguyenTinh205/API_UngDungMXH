const db = require("../config/database");

const savePost = async (userId, postId) => {
  const result = await db.query(
    `
    INSERT INTO saved_posts (user_id, post_id)
    VALUES ($1, $2)
    ON CONFLICT DO NOTHING
    RETURNING *`,
    [userId, postId]
  );
  return result.rows[0] || null;
};
const unSavePost = async (userId, postId) => {
  const result = await db.query(
    `
    DELETE FROM saved_posts
    WHERE user_id = $1 AND post_id = $2
    RETURNING *
    `,
    [userId, postId]
  );
  return result.rows[0] || null;
};

module.exports = {
  savePost,
  unSavePost,
};
