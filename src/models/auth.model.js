const db = require("../config/database");

const findByEmail = async (email) => {
  const result = await db.query("SELECT * FROM users WHERE email = $1", [
    email,
  ]);
  return result.rows[0];
};

const findById = async (id) => {
  const result = await db.query("SELECT * FROM users WHERE id = $1", [id]);
  return result.rows[0];
};

const findByEmailAndId = async (email, id) => {
  const result = await db.query(
    "SELECT * FROM users WHERE email = $1 AND id = $2",
    [email, id]
  );
  return result.rows[0];
};

const checkEmail = async (email) => {
  const result = await db.query(
    "SELECT id, email_verified FROM users WHERE email = $1",
    [email]
  );
  return result.rows[0];
};

const createUser = async ({ full_name, birthday, email, password_hash }) => {
  const result = await db.query(
    `
      INSERT INTO users (full_name, birthday, email, password_hash)
      VALUES ($1, $2, $3, $4)
      RETURNING id, email, email_verified
    `,
    [full_name, birthday, email, password_hash]
  );

  return result.rows[0];
};

const updateUser = async (id, full_name, birthday, password_hash) => {
  const result = await db.query(
    `
      UPDATE users
      SET
        full_name = $1,
        birthday = $2,
        password_hash = $3,
        updated_at = NOW()
      WHERE id = $4
      RETURNING id, email
    `,
    [full_name, birthday, password_hash, id]
  );

  return result.rows[0];
};

const saveEmail = async (user_id, email, otp_code) => {
  const result = await db.query(
    `
      INSERT INTO email_verification_otps (
        user_id,
        email,
        otp_code,
        expires_at,
        status
      )
      VALUES (
        $1,
        $2,
        $3,
        CURRENT_TIMESTAMP + INTERVAL '5 minutes',
        'pending'
      )
      ON CONFLICT (user_id) WHERE status = 'pending'
      DO UPDATE SET
        otp_code = EXCLUDED.otp_code,
        expires_at = EXCLUDED.expires_at,
        status = 'pending',
        used_at = NULL,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, user_id, email, expires_at, status
    `,
    [user_id, email, otp_code]
  );

  return result.rows[0];
};

const verifyOtp = async (user_id, email, otp_code) => {
  const result = await db.query(
    `
      WITH valid_otp AS (
        SELECT id, user_id
        FROM email_verification_otps
        WHERE
          user_id = $1
          AND email = $2
          AND otp_code = $3
          AND status = 'pending'
          AND expires_at > CURRENT_TIMESTAMP
        LIMIT 1
      ),
      updated_otp AS (
        UPDATE email_verification_otps
        SET
          status = 'used',
          used_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
        FROM valid_otp
        WHERE email_verification_otps.id = valid_otp.id
        RETURNING email_verification_otps.id AS otp_id,
                  email_verification_otps.user_id
      ),
      updated_user AS (
        UPDATE users
        SET
          is_active = TRUE,
          email_verified = TRUE,
          email_verified_at = CURRENT_TIMESTAMP,
          is_first_login = TRUE
        FROM updated_otp
        WHERE users.id = updated_otp.user_id
        RETURNING users.id AS user_id,
                  users.email,
                  users.email_verified
      )
      SELECT * FROM updated_user;
    `,
    [user_id, email, otp_code]
  );

  return result.rows[0];
};

const insertRefreshToken = async (user_id, token_hash) => {
  const result = await db.query(
    `
      INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
      VALUES ($1, $2, NOW() + INTERVAL '7 days')
      RETURNING id, user_id, expires_at, created_at;
    `,
    [user_id, token_hash]
  );

  return result.rows[0];
};

const checkRefreshToken = async (token_hash) => {
  const result = await db.query(
    `
    SELECT u.username as username,u.full_name as full_name,u.avatar as avatar, u.id as id, u.email as email, r.id as id_token
      FROM refresh_tokens r join users u on r.user_id=u.id
      WHERE r.token_hash = $1
        AND r.revoked = FALSE
        AND r.expires_at > NOW()
    `,
    [token_hash]
  );

  return result.rows[0];
};

const revokeRefreshToken = async (tokenId) => {
  await db.query(
    `
      UPDATE refresh_tokens
      SET revoked = TRUE,
          last_used_at = NOW()
      WHERE id = $1
    `,
    [tokenId]
  );
};

const resetPassword = async (id, newPassword) => {
  const result = await db.query(
    `
    UPDATE users
    SET password_hash = $1
    WHERE id = $2
    `,
    [newPassword, id]
  );
  return result.rows[0] || null;
};

module.exports = {
  findByEmail,
  findById,
  findByEmailAndId,
  checkEmail,
  createUser,
  updateUser,
  saveEmail,
  verifyOtp,
  insertRefreshToken,
  checkRefreshToken,
  revokeRefreshToken,
  resetPassword,
};
