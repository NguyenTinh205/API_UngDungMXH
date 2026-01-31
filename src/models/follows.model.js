const db = require("../config/database");

const followUser = async (followerId, followingId) => {
  const result = await db.query(
    `
    INSERT INTO follows (follower_id, following_id)
    VALUES ($1, $2)
    ON CONFLICT DO NOTHING
    RETURNING *
    `,
    [followerId, followingId]
  );

  return result.rows[0] || null;
};

const unfollowUser = async (followerId, followingId) => {
  const result = await db.query(
    `
    DELETE FROM follows
    WHERE follower_id = $1
      AND following_id = $2
    RETURNING *
    `,
    [followerId, followingId]
  );

  return result.rows[0] || null;
};

const isFollowing = async (followerId, followingId) => {
  const result = await db.query(
    `
    SELECT 1
    FROM follows
    WHERE follower_id = $1
      AND following_id = $2
    `,
    [followerId, followingId]
  );

  return result.rowCount > 0;
};

module.exports = {
  followUser,
  unfollowUser,
  isFollowing,
};
