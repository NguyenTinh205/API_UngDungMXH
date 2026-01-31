const db = require("../config/database");
const { onlineUsers } = require("../socket/index");
const checkExistedUsername = async (userId, username) => {
  const result = await db.query(
    `
    SELECT username FROM users WHERE username = $1 AND id != $2
    `,
    [username, userId]
  );
  return result.rows[0];
};
const updateProfile = async (userId, fields) => {
  const keys = [];
  const values = [];
  let index = 1;

  for (const key in fields) {
    if (fields[key] !== undefined) {
      keys.push(`${key} = $${index}`);
      values.push(fields[key]);
      index++;
    }
  }
  console.log();
  if (keys.length === 0) return null;

  const query = `
    UPDATE users
    SET ${keys.join(", ")}, updated_at = NOW()
    WHERE id = $${index}
    RETURNING id, email, username, full_name, avatar
  `;
  console.log(query);
  values.push(userId);

  const result = await db.query(query, values);
  return result.rows[0];
};
const getProfileInfo = async (profileId, viewerId) => {
  const result = await db.query(
    `
    SELECT
    u.id,
    u.username,
    u.full_name,
    u.avatar,

    COUNT(DISTINCT f1.follower_id)  AS followers_count,
    COUNT(DISTINCT f2.following_id) AS following_count,

    EXISTS (
        SELECT 1
        FROM follows f
        WHERE f.follower_id = $2
          AND f.following_id = $1
    ) AS is_following, 

    ($1 = $2) AS is_owner

    FROM users u
    LEFT JOIN follows f1 ON f1.following_id = u.id
    LEFT JOIN follows f2 ON f2.follower_id = u.id
    WHERE u.id = $1
    GROUP BY u.id, u.username
  `,
    [profileId, viewerId]
  );
  return result.rows[0];
};

const getFollowers = async (profileId, limit, cursor) => {
  const result = await db.query(
    `
      SELECT
        u.id,
        u.username,
        u.avatar,
        f.created_at
      FROM follows f JOIN users u ON u.id = f.follower_id
      WHERE f.following_id = $1
            AND (
                  $2::timestamptz IS NULL
                  OR f.created_at < $2
                )
      ORDER BY f.created_at DESC
      LIMIT $3;
    `,
    [profileId, cursor, limit]
  );
  const rows = result.rows;
  const nextCursor =
    rows.length === limit ? rows[rows.length - 1].created_at : null;
  return {
    rows,
    nextCursor,
  };
};
const getFollowing = async (profileId, limit, cursor) => {
  const result = await db.query(
    `
    SELECT
      u.id,
      u.username,
      u.avatar,
      f.created_at
    FROM follows f
    JOIN users u ON u.id = f.following_id
    WHERE f.follower_id = $1
      AND ($2::timestamptz IS NULL OR f.created_at < $2)
    ORDER BY f.created_at DESC
    LIMIT $3
    `,
    [profileId, cursor, limit]
  );

  const rows = result.rows;
  const nextCursor =
    rows.length === limit ? rows[rows.length - 1].created_at : null;

  return { rows, nextCursor };
};
const findUserByUsername = async (viewerId, username) => {
  const result = await db.query(
    `
    SELECT
  u.id,
  u.username,
  u.avatar,
  (u.id = $1) AS is_me,
  EXISTS (
    SELECT 1
    FROM follows f
    WHERE f.follower_id = u.id
      AND f.following_id = $1
  ) AS is_follower,
  EXISTS (
    SELECT 1
    FROM follows f
    WHERE f.follower_id = $1
      AND f.following_id = u.id
  ) AS is_following

FROM users u
WHERE u.username ILIKE '%' || $2 || '%'
    `,
    [viewerId, username]
  );

  return result.rows;
};
const getUserDetails = async (id) => {
  const result = await db.query(
    `
    SELECT username, full_name, gender, phone, address, avatar
    FROM users
    WHERE id = $1
    `,
    [id]
  );
  return result.rows[0] || null;
};
const getUsersOnline = async (viewerId) => {
  const query = `
    SELECT
      u.id,
      u.username,
      u.full_name,
      u.avatar
    FROM follows fl
    JOIN users u ON fl.following_id = u.id
    WHERE fl.follower_id = $1
  `;

  const { rows } = await db.query(query, [viewerId]);

  return rows.map((u) => ({
    ...u,
    is_online: onlineUsers.has(u.id),
  }));
};
module.exports = {
  checkExistedUsername,
  updateProfile,
  getProfileInfo,
  getFollowers,
  getFollowing,
  findUserByUsername,
  getUserDetails,
  getUsersOnline
};
