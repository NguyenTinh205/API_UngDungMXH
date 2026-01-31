const db = require("../config/database");

const createNotification = async ({
  user_id,
  actor_id,
  type,
  target_id,
  target_type,
  content,
}) => {
  const { rows } = await db.query(
    `
    INSERT INTO notifications (
      user_id,
      actor_id,
      type,
      target_id,
      target_type,
      content
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *
    `,
    [user_id, actor_id, type, target_id, target_type, content]
  );

  return rows[0];
};
const getUnreadNotifications = async ({
  userId,
  limit = 20,
  cursorTime = null,
}) => {
  const { rows } = await db.query(
    `
    SELECT
      n.id,
      n.type,
      n.content,
      n.target_id,
      n.target_type,
      n.is_read,
      n.created_at,

      a.id AS actor_id,
      a.username AS actor_username,
      a.full_name AS actor_full_name,
      a.avatar AS actor_avatar

    FROM notifications n
    JOIN users a ON a.id = n.actor_id

    WHERE n.user_id = $1
      AND n.is_read = false
      AND ($3::timestamptz IS NULL OR n.created_at < $3)

    ORDER BY n.created_at DESC
    LIMIT $2;
    `,
    [userId, Number(limit), cursorTime]
  );

  const nextCursorTime =
    rows.length === Number(limit) ? rows[rows.length - 1].created_at : null;

  return {
    notifications: rows,
    nextCursor: nextCursorTime,
  };
};
const getAllNotifications = async ({
  userId,
  limit = 20,
  cursorTime = null,
}) => {
  const { rows } = await db.query(
    `
    SELECT
      n.id,
      n.type,
      n.content,
      n.target_id,
      n.target_type,
      n.is_read,
      n.created_at,

      a.id AS actor_id,
      a.username AS actor_username,
      a.full_name AS actor_full_name,
      a.avatar AS actor_avatar

    FROM notifications n
    JOIN users a ON a.id = n.actor_id

    WHERE n.user_id = $1
      AND ($3::timestamptz IS NULL OR n.created_at < $3)

    ORDER BY n.created_at DESC
    LIMIT $2;
    `,
    [userId, Number(limit), cursorTime]
  );

  const nextCursorTime =
    rows.length === Number(limit) ? rows[rows.length - 1].created_at : null;

  return {
    notifications: rows,
    nextCursor: nextCursorTime,
  };
};

const markNotificationAsRead = async ({ userId, notificationId }) => {
  const { rowCount } = await db.query(
    `
    UPDATE notifications
    SET is_read = true,
        read_at = NOW()
    WHERE user_id = $1
      AND id = $2
      AND is_read = false
    `,
    [userId, notificationId]
  );

  return rowCount > 0;
};

module.exports = {
  createNotification,
  getUnreadNotifications,
  getAllNotifications,
  markNotificationAsRead,
};
