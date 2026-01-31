const db = require("../config/database");

const createPost = async ({ userId, content, media, privacy }) => {
  const result = await db.query(
    `
      INSERT INTO posts (
        user_id,
        content,
        media,
        privacy
      )
      VALUES ($1, $2, $3::jsonb, $4)
      RETURNING *
      `,
    [userId, content, JSON.stringify(media), privacy]
  );
  return result.rows[0];
};
const getPostsProfile = async ({
  profileId,
  viewerId,
  limit = 5,
  cursor = null,
}) => {
  const query = `
    SELECT
          u.id          AS user_id,
          u.username    AS user_username,
          u.avatar      AS user_avatar,

          p.id          AS post_id,
          p.content     AS post_content,
          p.media       AS post_media,
          p.privacy     AS post_privacy,
          p.status      AS post_status,
          p.comment_count,
          p.like_count,
          p.original_post_id,
          p.created_at,

          ou.id         AS original_user_id,
          ou.username   AS original_user_username,
          ou.avatar     AS original_user_avatar,
          op.content    AS original_content,
          op.media      AS original_media,
          op.created_at AS original_created_at,

          EXISTS (
                  SELECT 1
                  FROM post_likes pl
                  WHERE pl.post_id = p.id AND pl.user_id = $2 ) AS is_liked,

          EXISTS (
                  SELECT 1
                  FROM saved_posts sp
                  WHERE sp.post_id = p.id AND sp.user_id = $2) AS is_saved,

          (p.user_id = $2) AS is_owner,

          (p.privacy = 'public' AND (op.id IS NULL OR (op.privacy = 'public' AND op.user_id <> $2))) AS allowed_to_share

    FROM users u
    JOIN posts p ON p.user_id = u.id
    LEFT JOIN posts op ON p.original_post_id = op.id
    LEFT JOIN users ou ON op.user_id = ou.id

    WHERE p.user_id = $1
          AND p.status = 'active'
          AND (
                p.user_id = $2
                OR p.privacy = 'public'
                OR (
                    p.privacy = 'followers'
                    AND EXISTS (
                                SELECT 1
                                FROM follows f
                                WHERE f.follower_id = $2 AND f.following_id = p.user_id
                        )
                    )
              )     
          AND ( 
              op.id IS NULL
              OR (op.privacy = 'public' AND op.status = 'active')
          )
          AND (
              $3::timestamptz IS NULL
              OR p.created_at < $3
          )

    ORDER BY p.created_at DESC
    LIMIT $4;
  `;
  const result = await db.query(query, [profileId, viewerId, cursor, limit]);
  const rows = result.rows;
  const nextCursor =
    rows.length === limit ? rows[rows.length - 1].created_at : null;

  return {
    rows,
    nextCursor,
  };
};

const findPostById = async (postId) => {
  const result = await db.query(
    `
    SELECT * 
    FROM posts 
    WHERE id = $1 AND status = 'active'
    `,
    [postId]
  );
  return result.rows[0];
};
const sharePost = async ({
  userId,
  originalPostId,
  content = null,
  privacy = "public",
}) => {
  const result = await db.query(
    `
      INSERT INTO posts (
        user_id,
        content,
        privacy,
        original_post_id
      )
      VALUES ($1, $2, $3, $4)
      RETURNING *
      `,
    [userId, content, privacy, originalPostId]
  );

  return result.rows[0];
};
const getPostFeed = async ({ viewerId, cursor, limit }) => {
  const query = `
  SELECT

  u.id         AS user_id,
  u.username   AS user_username,
  u.avatar     AS user_avatar,


  p.id         AS post_id,
  p.content    AS post_content,
  p.media      AS post_media,
  p.privacy    AS post_privacy,
  p.status     AS post_status,
  p.comment_count,
  p.like_count,
  p.original_post_id,
  p.created_at,

  ou.id        AS original_user_id,
  ou.username  AS original_user_username,
  ou.avatar    AS original_user_avatar,
  op.content   AS original_content,
  op.media     AS original_media,
  op.created_at AS original_created_at,

  EXISTS (
    SELECT 1
    FROM post_likes pl
    WHERE pl.post_id = p.id
      AND pl.user_id = $1
  ) AS is_liked,

  EXISTS (
    SELECT 1
    FROM saved_posts sp
    WHERE sp.post_id = p.id
      AND sp.user_id = $1
  ) AS is_saved,

  (p.user_id = $1) AS is_owner,

  (
    p.privacy = 'public'
    AND (op.id IS NULL OR (op.privacy = 'public' AND op.user_id <> $1))
  ) AS allowed_to_share

FROM posts p
JOIN users u ON u.id = p.user_id

LEFT JOIN posts op ON p.original_post_id = op.id
LEFT JOIN users ou ON ou.id = op.user_id

WHERE
  p.status = 'active'
  AND (
    p.user_id = $1
    OR EXISTS (
      SELECT 1
      FROM follows f
      WHERE f.follower_id = $1
        AND f.following_id = p.user_id
    )
  )

  AND (
    p.user_id = $1
    OR p.privacy = 'public'
    OR (
      p.privacy = 'followers'
      AND EXISTS (
        SELECT 1
        FROM follows f
        WHERE f.follower_id = $1
          AND f.following_id = p.user_id
      )
    )
  )

  AND (
    op.id IS NULL
    OR (
      op.status = 'active'
      AND op.privacy = 'public'
    )
  )

  AND (
    $2::timestamptz IS NULL
    OR p.created_at < $2
  )

ORDER BY p.created_at DESC
LIMIT $3;
    `;
  const result = await db.query(query, [viewerId, cursor, limit]);
  const rows = result.rows;
  const nextCursor =
    rows.length === limit ? rows[rows.length - 1].created_at : null;
  return {
    rows,
    nextCursor,
  };
};
const deletePost = async (postId) => {
  const result = await db.query(
    `
    UPDATE posts
    SET status = 'deleted'
    WHERE id = $1
      AND status <> 'deleted'
    RETURNING id;
    `,
    [postId]
  );

  return result.rowCount > 0;
};
const updatePostPrivacy = async ({ postId, userId, privacy }) => {
  const result = await db.query(
    `
    UPDATE posts
    SET privacy = $1,
        updated_at = NOW()
    WHERE id = $2
      AND user_id = $3
      AND status = 'active'
    RETURNING id, privacy;
    `,
    [privacy, postId, userId]
  );

  return result.rows[0] || null;
};
const getPostSave = async ({ viewerId, cursor, limit }) => {
  const query = `
  SELECT
  u.id         AS user_id,
  u.username   AS user_username,
  u.avatar     AS user_avatar,

  p.id         AS post_id,
  p.content    AS post_content,
  p.media      AS post_media,
  p.privacy    AS post_privacy,
  p.status     AS post_status,
  p.comment_count,
  p.like_count,
  p.original_post_id,
  p.created_at,

  ou.id        AS original_user_id,
  ou.username  AS original_user_username,
  ou.avatar    AS original_user_avatar,
  op.content   AS original_content,
  op.media     AS original_media,
  op.created_at AS original_created_at,

  EXISTS (
    SELECT 1
    FROM post_likes pl
    WHERE pl.post_id = p.id
      AND pl.user_id = $1
  ) AS is_liked,

  TRUE AS is_saved,

  (p.user_id = $1) AS is_owner,

  (
    p.privacy = 'public'
    AND (op.id IS NULL OR (op.privacy = 'public' AND op.user_id <> $1))
  ) AS allowed_to_share


FROM saved_posts sp
JOIN posts p
  ON p.id = sp.post_id
JOIN users u
  ON u.id = p.user_id

LEFT JOIN posts op
  ON p.original_post_id = op.id
LEFT JOIN users ou
  ON ou.id = op.user_id

WHERE
  sp.user_id = $1

  AND p.status = 'active'

  AND (
    p.user_id = $1
    OR p.privacy = 'public'
    OR (
      p.privacy = 'followers'
      AND EXISTS (
        SELECT 1
        FROM follows f
        WHERE f.follower_id = $1
          AND f.following_id = p.user_id
      )
    )
  )

  AND (
    op.id IS NULL
    OR (
      op.status = 'active'
      AND (
        op.privacy = 'public'
        OR op.user_id = $1
      )
    )
  )

  AND (
    $2::timestamptz IS NULL
    OR sp.created_at < $2
  )

ORDER BY sp.created_at DESC
LIMIT $3;
`;
  const result = await db.query(query, [viewerId, cursor, limit]);
  const rows = result.rows;
  const nextCursor =
    rows.length === limit ? rows[rows.length - 1].created_at : null;
  return {
    rows,
    nextCursor,
  };
};
const searchPostsByContent = async ({
  viewerId,
  keyword,
  limit = 20,
  cursor = null,
}) => {
  const query = `
    SELECT
      u.id         AS user_id,
      u.username   AS user_username,
      u.avatar     AS user_avatar,

      p.id         AS post_id,
      p.content    AS post_content,
      p.media      AS post_media,
      p.privacy    AS post_privacy,
      p.status     AS post_status,
      p.comment_count,
      p.like_count,
      p.original_post_id,
      p.created_at,

      ou.id        AS original_user_id,
      ou.username  AS original_user_username,
      ou.avatar    AS original_user_avatar,
      op.content   AS original_content,
      op.media     AS original_media,
      op.created_at AS original_created_at,

      EXISTS (
        SELECT 1
        FROM post_likes pl
        WHERE pl.post_id = p.id
          AND pl.user_id = $1
      ) AS is_liked,

      EXISTS (
        SELECT 1
        FROM saved_posts sp
        WHERE sp.post_id = p.id
          AND sp.user_id = $1
      ) AS is_saved,

      (p.user_id = $1) AS is_owner,

      (
        p.privacy = 'public'
        AND (
          op.id IS NULL
          OR (op.privacy = 'public' AND op.user_id <> $1)
        )
      ) AS allowed_to_share

    FROM posts p
    JOIN users u ON u.id = p.user_id

    LEFT JOIN posts op ON p.original_post_id = op.id
    LEFT JOIN users ou ON ou.id = op.user_id

    WHERE
      p.status = 'active'
      AND p.content ILIKE '%' || $2 || '%'

      AND (
        p.user_id = $1
        OR p.privacy = 'public'
        OR (
          p.privacy = 'followers'
          AND EXISTS (
            SELECT 1
            FROM follows f
            WHERE f.follower_id = $1
              AND f.following_id = p.user_id
          )
        )
      )

      AND (
        op.id IS NULL
        OR (
          op.status = 'active'
          AND op.privacy = 'public'
        )
      )

      AND (
        $3::timestamptz IS NULL
        OR p.created_at < $3
      )

    ORDER BY p.created_at DESC
    LIMIT $4;
  `;

  const result = await db.query(query, [viewerId, keyword, cursor, limit]);

  const rows = result.rows;
  const nextCursor =
    rows.length === limit ? rows[rows.length - 1].created_at : null;

  return {
    rows,
    nextCursor,
  };
};
const getPostById = async ({ viewerId, postId }) => {
  const query = `
    SELECT
      u.id         AS user_id,
      u.username   AS user_username,
      u.avatar     AS user_avatar,

      p.id         AS post_id,
      p.content    AS post_content,
      p.media      AS post_media,
      p.privacy    AS post_privacy,
      p.status     AS post_status,
      p.comment_count,
      p.like_count,
      p.original_post_id,
      p.created_at,

      ou.id        AS original_user_id,
      ou.username  AS original_user_username,
      ou.avatar    AS original_user_avatar,
      op.content   AS original_content,
      op.media     AS original_media,
      op.created_at AS original_created_at,

      EXISTS (
        SELECT 1
        FROM post_likes pl
        WHERE pl.post_id = p.id
          AND pl.user_id = $1
      ) AS is_liked,

      EXISTS (
        SELECT 1
        FROM saved_posts sp
        WHERE sp.post_id = p.id
          AND sp.user_id = $1
      ) AS is_saved,

      (p.user_id = $1) AS is_owner,

      (
        p.privacy = 'public'
        AND (
          op.id IS NULL
          OR (op.privacy = 'public' AND op.user_id <> $1)
        )
      ) AS allowed_to_share

    FROM posts p
    JOIN users u ON u.id = p.user_id

    LEFT JOIN posts op ON p.original_post_id = op.id
    LEFT JOIN users ou ON ou.id = op.user_id

    WHERE
      p.status = 'active'
      AND p.id = $2

      AND (
        p.user_id = $1
        OR p.privacy = 'public'
        OR (
          p.privacy = 'followers'
          AND EXISTS (
            SELECT 1
            FROM follows f
            WHERE f.follower_id = $1
              AND f.following_id = p.user_id
          )
        )
      )

      AND (
        op.id IS NULL
        OR (
          op.status = 'active'
          AND op.privacy = 'public'
        )
      )

  `;

  const result = await db.query(query, [viewerId, postId]);

  return result.rows[0] || null;
};
module.exports = {
  createPost,
  getPostsProfile,
  findPostById,
  sharePost,
  getPostFeed,
  deletePost,
  updatePostPrivacy,
  getPostSave,
  searchPostsByContent,
  getPostById
};
