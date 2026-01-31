const db = require("../config/database");

const createComment = async ({ postId, userId, content }) => {
  const query = `
    INSERT INTO post_comments (post_id, user_id, content)
    VALUES ($1, $2, $3)
    RETURNING *;
  `;

  const { rows } = await db.query(query, [postId, userId, content]);
  return rows[0];
};

const createReplyComment = async ({
  postId,
  userId,
  parentId,
  replyToUserId,
  content,
}) => {
  const query = `
    INSERT INTO post_comments (
      post_id,
      user_id,
      parent_id,
      reply_to_user_id,
      content
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *;
  `;

  const { rows } = await db.query(query, [
    postId,
    userId,
    parentId,
    replyToUserId,
    content,
  ]);

  return rows[0];
};

const findCommentById = async (id) => {
  const result = await db.query(
    `
    SELECT * 
	  FROM post_comments 
	  WHERE id = $1 AND is_deleted = false
    `,
    [id]
  );
  return result.rows[0] || null;
};
const getParentComments = async ({
  postId,
  userId,
  cursorTime = null,
  limit = 10,
}) => {
  const query = `
    SELECT
      u.id AS user_id,
      u.username,
      u.full_name,
      u.avatar,
      pc.id AS comment_id,
      pc.content,
      pc.reply_count,
      pc.like_count,
      pc.created_at,
      EXISTS (
        SELECT 1
        FROM comment_likes cl
        WHERE cl.comment_id = pc.id AND cl.user_id = $2
      ) AS is_liked,
      (pc.user_id = $2) AS is_owner
    FROM post_comments pc
    JOIN users u ON pc.user_id = u.id
    WHERE pc.post_id = $1
      AND pc.is_deleted = false
      AND pc.parent_id IS NULL
      AND ($3::timestamptz IS NULL OR pc.created_at > $3)
    ORDER BY pc.created_at ASC
    LIMIT $4;
  `;

  const values = [postId, userId, cursorTime, limit];
  const { rows } = await db.query(query, values);

  const nextCursorTime =
    rows.length === limit ? rows[rows.length - 1].created_at : null;

  return {
    comments: rows,
    nextCursorTime,
  };
};
const getReplyComments = async ({
  parentId,
  userId,
  cursorTime = null,
  limit = 5,
}) => {
  const { rows } = await db.query(
    `
    SELECT
      pc.id AS reply_id,
      pc.post_id,
      pc.parent_id,
      pc.content,
      pc.reply_to_user_id,
      ru.username AS reply_to_username,
      pc.like_count,
      pc.created_at,
      u.id AS user_id,
      u.username,
      u.full_name,
      u.avatar,

      (pc.user_id = $2) AS is_owner,

      EXISTS (
        SELECT 1
        FROM comment_likes pcl
        WHERE pcl.comment_id = pc.id
          AND pcl.user_id = $2
      ) AS is_liked

    FROM post_comments pc
    JOIN users u ON pc.user_id = u.id
    LEFT JOIN users ru ON pc.reply_to_user_id = ru.id

    WHERE pc.parent_id = $1
      AND pc.is_deleted = false
      AND ($3::timestamptz IS NULL OR pc.created_at > $3)

    ORDER BY pc.created_at ASC
    LIMIT $4;
    `,
    [parentId, userId, cursorTime, Number(limit)]
  );

  const nextCursorTime =
    rows.length === limit ? rows[rows.length - 1].created_at : null;

  return {
    replies: rows,
    nextCursorTime,
  };
};
const deleteComment = async ({ commentId, userId }) => {
  const query = `
    UPDATE post_comments
    SET is_deleted = true,
        updated_at = NOW()
    WHERE id = $1
      AND user_id = $2
      AND is_deleted = false
    RETURNING *;
  `;

  const { rows } = await db.query(query, [commentId, userId]);
  return rows[0] || null;
};

module.exports = {
  createComment,
  createReplyComment,
  findCommentById,
  getParentComments,
  getReplyComments,
  deleteComment
};
