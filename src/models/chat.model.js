const db = require("../config/database");
const { onlineUsers } = require("../socket/index");
const isMember = async (conversationId, userId) => {
  const { rowCount } = await db.query(
    `SELECT 1
     FROM chat_conversation_members
     WHERE conversation_id = $1 AND user_id = $2
     LIMIT 1`,
    [conversationId, userId],
  );
  return rowCount > 0;
};

const getConversationById = async (conversationId) => {
  const { rows } = await db.query(
    `SELECT * FROM chat_conversations WHERE id = $1 LIMIT 1`,
    [conversationId],
  );
  return rows[0] || null;
};

const getOtherUserIdInDirect = (conversation, meId) => {
  if (!conversation || conversation.type !== "direct") return null;
  if (conversation.direct_user_low === meId)
    return conversation.direct_user_high;
  if (conversation.direct_user_high === meId)
    return conversation.direct_user_low;
  return null;
};

const getOrCreateDirectConversation = async (meId, otherUserId) => {
  const { rows } = await db.query(
    `INSERT INTO chat_conversations (type, direct_user_low, direct_user_high, created_by)
     VALUES (
       'direct',
       LEAST($1::uuid, $2::uuid),
       GREATEST($1::uuid, $2::uuid),
       $1::uuid
     )
     ON CONFLICT (direct_user_low, direct_user_high) WHERE type = 'direct'
     DO UPDATE SET updated_at = NOW()
     RETURNING id`,
    [meId, otherUserId],
  );

  const conversationId = rows[0].id;

  await db.query(
    `INSERT INTO chat_conversation_members (conversation_id, user_id)
     VALUES ($1::uuid, $2::uuid), ($1::uuid, $3::uuid)
     ON CONFLICT DO NOTHING`,
    [conversationId, meId, otherUserId],
  );

  return conversationId;
};

const createGroupConversation = async (meId, title, memberIds) => {
  const { rows } = await db.query(
    `INSERT INTO chat_conversations (type, title, created_by)
     VALUES ('group', $1, $2::uuid)
     RETURNING id`,
    [title, meId],
  );
  const conversationId = rows[0].id;

  const unique = Array.from(new Set([meId, ...(memberIds || [])]));

  await db.query(
    `INSERT INTO chat_conversation_members (conversation_id, user_id, role)
     VALUES ($1::uuid, $2::uuid, 'owner')
     ON CONFLICT DO NOTHING`,
    [conversationId, meId],
  );

  const others = unique.filter((id) => id !== meId);
  if (others.length) {
    const values = [];
    const params = [conversationId];
    let idx = 2;
    for (const uid of others) {
      values.push(`($1::uuid, $${idx}::uuid, 'member')`);
      params.push(uid);
      idx++;
    }
    await db.query(
      `INSERT INTO chat_conversation_members (conversation_id, user_id, role)
       VALUES ${values.join(", ")}
       ON CONFLICT DO NOTHING`,
      params,
    );
  }

  return conversationId;
};

const listConversations = async (meId, limit = 20, cursor = null) => {
  const { rows } = await db.query(
    `SELECT
        c.id,
        c.type,
        c.title,
        c.avatar_url,
        c.updated_at,
        cm.last_read_at,
        CASE
          WHEN c.type = 'direct' THEN
            (CASE WHEN c.direct_user_low = $1::uuid THEN c.direct_user_high ELSE c.direct_user_low END)
          ELSE NULL
        END AS other_user_id,
        u.username AS other_username,
        u.full_name AS other_full_name,
        u.avatar AS other_avatar,
        lm.id AS last_message_id,
        lm.content AS last_message,
        lm.sender_id AS last_sender_id,
        lm.created_at AS last_message_at,
        COALESCE((
          SELECT COUNT(*)
          FROM chat_messages m
          WHERE m.conversation_id = c.id
            AND m.sender_id <> $1::uuid
            AND m.created_at > COALESCE(cm.last_read_at, '1970-01-01'::timestamptz)
        ), 0) AS unread_count
     FROM chat_conversations c
     JOIN chat_conversation_members cm
       ON cm.conversation_id = c.id AND cm.user_id = $1::uuid AND cm.left_at IS NULL 
     LEFT JOIN LATERAL (
       SELECT id, content, sender_id, created_at
       FROM chat_messages
       WHERE conversation_id = c.id
       ORDER BY created_at DESC
       LIMIT 1
     ) lm ON TRUE
     LEFT JOIN users u
       ON u.id = CASE
         WHEN c.type = 'direct' THEN
           (CASE WHEN c.direct_user_low = $1::uuid THEN c.direct_user_high ELSE c.direct_user_low END)
         ELSE NULL
       END
     WHERE ($2::timestamptz IS NULL OR c.updated_at < $2::timestamptz)
     ORDER BY c.updated_at DESC
     LIMIT $3`,
    [meId, cursor, limit],
  );

  const result = rows.map((row) => ({
    ...row,
    isOnline:
      row.type === "direct" && row.other_user_id
        ? onlineUsers.has(row.other_user_id)
        : false,
  }));

  const nextCursor =
    result.length === limit ? result[result.length - 1].updated_at : null;

  return { rows: result, nextCursor };
};

const listMessages = async (conversationId, limit = 30, cursor = null) => {
  const { rows } = await db.query(
    `SELECT
        m.id,
        m.conversation_id,
        m.sender_id,
        m.content,
        m.meta,
        m.reply_to_id,
        m.created_at,
        ru.username AS reply_sender_username,
        rm.content AS reply_content
     FROM chat_messages m
     LEFT JOIN chat_messages rm ON rm.id = m.reply_to_id
     LEFT JOIN users ru ON ru.id = rm.sender_id
     WHERE m.conversation_id = $1::uuid
       AND ($2::timestamptz IS NULL OR m.created_at < $2::timestamptz)
     ORDER BY m.created_at DESC
     LIMIT $3`,
    [conversationId, cursor, limit],
  );

  const nextCursor =
    rows.length === limit ? rows[rows.length - 1].created_at : null;
  return { rows, nextCursor };
};

const sendMessage = async (
  conversationId,
  senderId,
  content,
  replyToId = null,
) => {
  const { rows } = await db.query(
    `INSERT INTO chat_messages (conversation_id, sender_id, content, reply_to_id)
     VALUES ($1::uuid, $2::uuid, $3, $4::uuid)
     RETURNING *`,
    [conversationId, senderId, content, replyToId],
  );
  return rows[0];
};

const isReplyValid = async (conversationId, replyToId) => {
  const { rowCount } = await db.query(
    `SELECT 1 FROM chat_messages WHERE id = $1::uuid AND conversation_id = $2::uuid LIMIT 1`,
    [replyToId, conversationId],
  );
  return rowCount > 0;
};

const markRead = async (conversationId, userId) => {
  const { rows } = await db.query(
    `UPDATE chat_conversation_members
     SET last_read_at = NOW()
     WHERE conversation_id = $1::uuid AND user_id = $2::uuid
     RETURNING last_read_at`,
    [conversationId, userId],
  );
  return rows[0] || null;
};
const addMember = async (conversationId, byUserId, memberIds) => {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const { rows: convRows } = await client.query(
      `SELECT type
       FROM chat_conversations
       WHERE id = $1`,
      [conversationId],
    );

    if (!convRows.length) throw new Error("CONVERSATION_NOT_FOUND");

    if (convRows[0].type === "direct")
      throw new Error("CANNOT_ADD_MEMBER_TO_DIRECT");

    const { rows: roleRows } = await client.query(
      `SELECT role
       FROM chat_conversation_members
       WHERE conversation_id = $1
         AND user_id = $2
         AND left_at IS NULL`,
      [conversationId, byUserId],
    );

    if (!roleRows.length) throw new Error("YOU_NOT_IN_CONVERSATION");

    if (!["owner", "admin"].includes(roleRows[0].role))
      throw new Error("NO_PERMISSION");

    const { rows: validUsers } = await client.query(
      `SELECT id
       FROM users
       WHERE id = ANY($1::uuid[])`,
      [memberIds],
    );

    const validIds = validUsers.map((u) => u.id);
    if (!validIds.length) throw new Error("NO_VALID_USERS");

    const { rows: insertedMembers } = await client.query(
      `INSERT INTO chat_conversation_members (conversation_id, user_id, role, left_at)
SELECT $1, uid, 'member', NULL
FROM unnest($2::uuid[]) uid
ON CONFLICT (conversation_id, user_id)
DO UPDATE SET
  left_at = NULL,
  role = 'member',
  joined_at = NOW()
RETURNING user_id, role, joined_at;`,
      [conversationId, validIds],
    );

    if (!insertedMembers.length) {
      await client.query("COMMIT");
      return {
        conversationId,
        addedMembers: [],
      };
    }

    const insertedIds = insertedMembers.map((m) => m.user_id);

    const { rows: addedMembers } = await client.query(
      `SELECT
         cm.user_id,
         cm.role,
         cm.joined_at,
         u.username,
         u.full_name,
         u.avatar
       FROM chat_conversation_members cm
       JOIN users u ON u.id = cm.user_id
       WHERE cm.conversation_id = $1
         AND cm.user_id = ANY($2::uuid[])`,
      [conversationId, insertedIds],
    );

    await client.query(
      `UPDATE chat_conversations
       SET updated_at = NOW()
       WHERE id = $1`,
      [conversationId],
    );

    await client.query("COMMIT");

    return {
      conversationId,
      addedMembers,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

const removeMember = async (conversationId, byUserId, targetUserId) => {
  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const { rows: convRows } = await client.query(
      `SELECT type FROM chat_conversations WHERE id = $1 AND is_deleted = FALSE`,
      [conversationId],
    );
    if (!convRows.length) throw new Error("CONVERSATION_NOT_FOUND");
    if (convRows[0].type === "direct")
      throw new Error("DIRECT_CHAT_CANNOT_REMOVE_MEMBER");

    const { rows: roleRows } = await client.query(
      `SELECT role FROM chat_conversation_members
       WHERE conversation_id=$1 AND user_id=$2 AND left_at IS NULL`,
      [conversationId, byUserId],
    );
    if (!roleRows.length) throw new Error("YOU_NOT_IN_CONVERSATION");

    const myRole = roleRows[0].role;
    if (myRole !== "owner" && myRole !== "admin")
      throw new Error("NO_PERMISSION");

    const { rows: targetRows } = await client.query(
      `SELECT role FROM chat_conversation_members
       WHERE conversation_id=$1 AND user_id=$2 AND left_at IS NULL`,
      [conversationId, targetUserId],
    );
    if (!targetRows.length) throw new Error("TARGET_NOT_IN_CONVERSATION");
    if (targetRows[0].role === "owner") throw new Error("CANNOT_REMOVE_OWNER");
    if (byUserId === targetUserId) throw new Error("USE_LEAVE_API");

    await client.query(
      `UPDATE chat_conversation_members
       SET left_at = NOW()
       WHERE conversation_id=$1 AND user_id=$2 AND left_at IS NULL`,
      [conversationId, targetUserId],
    );

    const { rows: countRows } = await client.query(
      `SELECT COUNT(*)::int AS count
       FROM chat_conversation_members
       WHERE conversation_id=$1 AND left_at IS NULL`,
      [conversationId],
    );

    if (countRows[0].count <= 1) {
      await client.query(
        `UPDATE chat_conversations SET is_deleted = TRUE WHERE id=$1`,
        [conversationId],
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

const leaveConversation = async (conversationId, userId) => {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `SELECT role FROM chat_conversation_members
       WHERE conversation_id = $1
         AND user_id = $2
         AND left_at IS NULL`,
      [conversationId, userId],
    );

    if (!rows.length) throw new Error("NOT_MEMBER");

    if (rows[0].role === "owner") return "OWNER_CANNOT_LEAVE";

    await client.query(
      `UPDATE chat_conversation_members
       SET left_at = NOW()
       WHERE conversation_id = $1
         AND user_id = $2
         AND left_at IS NULL`,
      [conversationId, userId],
    );

    const { rows: convRows } = await client.query(
      `SELECT type FROM chat_conversations WHERE id = $1`,
      [conversationId],
    );
    if (!convRows.length) throw new Error("CONVERSATION_NOT_FOUND");

    const { rows: countRows } = await client.query(
      `SELECT COUNT(*)::int AS count
       FROM chat_conversation_members
       WHERE conversation_id = $1
         AND left_at IS NULL`,
      [conversationId],
    );

    if (convRows[0].type === "group" && countRows[0].count <= 1) {
      await client.query(
        `UPDATE chat_conversations
         SET is_deleted = TRUE,
             updated_at = NOW()
         WHERE id = $1`,
        [conversationId],
      );
      await client.query("COMMIT");
      return "GROUP_DELETED";
    }

    await client.query(
      `UPDATE chat_conversations
       SET updated_at = NOW()
       WHERE id = $1`,
      [conversationId],
    );

    await client.query("COMMIT");
    return "LEFT";
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

const updateConversation = async (
  conversationId,
  userId,
  { title, avatar },
) => {
  const { rowCount } = await db.query(
    `UPDATE chat_conversations c
     SET title = COALESCE($2, c.title),
         avatar_url = COALESCE($3, c.avatar_url),
         updated_at = NOW()
     WHERE c.id = $1
       AND EXISTS (
         SELECT 1
         FROM chat_conversation_members m
         WHERE m.conversation_id = c.id
           AND m.user_id = $4
           AND m.left_at IS NULL
           AND m.role IN ('owner','admin')
       )`,
    [conversationId, title || null, avatar || null, userId],
  );

  if (rowCount === 0) throw new Error("NO_PERMISSION_OR_NOT_FOUND");
};

const isAdminOrOwner = async (conversationId, userId) => {
  const { rows } = await db.query(
    `SELECT role
     FROM chat_conversation_members
     WHERE conversation_id = $1
       AND user_id = $2
       AND left_at IS NULL`,
    [conversationId, userId],
  );

  if (!rows.length) return false;
  return rows[0].role === "owner" || rows[0].role === "admin";
};
const getMembers = async (conversationId) => {
  const { rows } = await db.query(
    `SELECT 
      cm.user_id,
      cm.role,
      cm.joined_at,
      u.username,
      u.full_name,
      u.avatar
     FROM chat_conversation_members cm
     JOIN users u ON u.id = cm.user_id
     WHERE cm.conversation_id = $1
       AND cm.left_at IS NULL
     ORDER BY 
       CASE cm.role
         WHEN 'owner' THEN 1
         WHEN 'admin' THEN 2
         ELSE 3
       END,
       cm.joined_at ASC`,
    [conversationId],
  );
  return rows;
};
module.exports = {
  isMember,
  getConversationById,
  getOtherUserIdInDirect,
  getOrCreateDirectConversation,
  createGroupConversation,
  listConversations,
  listMessages,
  sendMessage,
  isReplyValid,
  markRead,
  addMember,
  removeMember,
  updateConversation,
  leaveConversation,
  isAdminOrOwner,
  getMembers,
};
