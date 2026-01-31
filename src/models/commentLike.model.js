const db = require("../config/database");

const likeComment = async (commentId, userId) => {
  const result = await db.query(
    `
    INSERT INTO comment_likes (comment_id, user_id)
    VALUES ($1, $2)
    ON CONFLICT DO NOTHING
    RETURNING *
    `,
    [commentId, userId]
  );
  return result.rows[0] || null;
};
const unLikeComment = async (commentId, userId) => {
  const result = await db.query(
    `
    DELETE FROM comment_likes
    WHERE comment_id = $1
    AND user_id = $2
    RETURNING *`,
    [commentId, userId]
  );
  return result.rows[0] || null;
};
module.exports = {
  likeComment,
  unLikeComment,
};
