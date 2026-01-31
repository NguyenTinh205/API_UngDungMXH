const bcrypt = require("bcrypt");

const Auth = require("../models/auth.model");
const generateOTP = require("../utils/generateOtp");
const { generateRandomToken } = require("../utils/generateRandomToken");
const { sendOTPEmail } = require("../utils/mailer");
const { hashToken } = require("../utils/hash");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require("../utils/jwt");
const {
  ok,
  badRequest,
  unauthorized,
  notFound,
  conflict,
  serverError,
} = require("../utils/response");
const { isValidEmail, isStrongPassword } = require("../utils/validators");
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await Auth.findByEmail(email);
    if (!user) return unauthorized(res, "Email không tồn tại");
    if (!user.email_verified) return unauthorized(res, "Email chưa xác thực");
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) return unauthorized(res, "Mật khẩu không đúng");

    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      username: user.username,
      fullname: user.full_name,
      avatar: user.avatar,
    });

    const refreshToken = generateRandomToken();

    const refreshTokenHash = hashToken(refreshToken);

    await Auth.insertRefreshToken(user.id, refreshTokenHash);

    return ok(res, 200, {
      message: "Đăng nhập thành công",
      access_token: accessToken,
      refresh_token: refreshToken,
      isFirstLogin: user.is_first_login,
    });
  } catch (error) {
    console.error(error);
    return serverError(res);
  }
};

const checkEmail = async (req, res) => {
  try {
    const { email } = req.body;

    if (!isValidEmail(email)) {
      return badRequest(res, "Email không hợp lệ");
    }

    const user = await Auth.checkEmail(email);

    if (!user || !user.email_verified) {
      return ok(res, 200, { message: "Email hợp lệ" });
    }

    return conflict(res, "Email đã tồn tại");
  } catch (error) {
    console.error(error);
    return serverError(res);
  }
};

const register = async (req, res) => {
  try {
    const { full_name, birthday, email, password } = req.body;

    if (!isValidEmail(email)) {
      return badRequest(res, "Email không hợp lệ");
    }

    const password_hash = await bcrypt.hash(password, 10);
    const existedAuth = await Auth.checkEmail(email);

    if (existedAuth && !existedAuth.email_verified) {
      const userAfterUpdate = await Auth.updateUser(
        existedAuth.id,
        full_name,
        birthday,
        password_hash
      );

      if (!userAfterUpdate) {
        return unauthorized(res, "Đăng ký không thành công");
      }

      return ok(res, 201, {
        message: "Đăng ký thành công",
        user_id: userAfterUpdate.id,
        email: userAfterUpdate.email,
      });
    }

    const user = await Auth.createUser({
      full_name,
      birthday,
      email,
      password_hash,
    });
    if (!user) return unauthorized(res, "Đăng ký không thành công");

    return ok(res, 201, {
      message: "Đăng ký thành công",
      user_id: user.id,
      email: user.email,
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);
    return serverError(res);
  }
};

const sendOtpToRegister = async (req, res) => {
  try {
    const { user_id, email } = req.body;

    if (!user_id || !isValidEmail(email)) {
      return badRequest(res, "Thiếu hoặc sai định dạng email/user_id");
    }

    const user = await Auth.findByEmailAndId(email, user_id);
    if (!user) return notFound(res, "Email không tồn tại");

    const otp_code = generateOTP();

    await Auth.saveEmail(user_id, email, otp_code);
    await sendOTPEmail(email, otp_code);

    return ok(res, 201, { message: "OTP đã được gửi qua email" });
  } catch (error) {
    console.error("SEND OTP ERROR:", error);
    return serverError(res);
  }
};

const verifyOtp = async (req, res) => {
  try {
    const { user_id, email, otp_code } = req.body;

    if (!user_id || !isValidEmail(email) || !otp_code) {
      return badRequest(res, "Thiếu thông tin xác thực", {
        code: "MISSING_FIELDS",
      });
    }

    const result = await Auth.verifyOtp(user_id, email, otp_code);
    if (!result) {
      return badRequest(res, "OTP không hợp lệ hoặc đã hết hạn", {
        code: "INVALID_OTP",
      });
    }

    return ok(res, 200, { message: "Xác nhận email thành công" });
  } catch (error) {
    console.error("VERIFY OTP ERROR:", error);
    return serverError(res);
  }
};

const checkRefreshToken = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token)
      return res.json({ success: false, message: "không có dữ liệu" });

    const tokenRecord = await Auth.checkRefreshToken(hashToken(refresh_token));
    if (!tokenRecord)
      return res.json({
        success: false,
        message: "token đã bại thu hồi hoặc đã hết hạn",
      });

    const accessToken = signAccessToken({
      id: tokenRecord.id,
      email: tokenRecord.email,
      username: tokenRecord.username,
      fullname: tokenRecord.full_name,
      avatar: tokenRecord.avatar,
    });

    return res.json({ success: true, access_token: accessToken });
  } catch (error) {
    return res.json({ success: false, message: "Server Error" });
  }
};

const logout = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) return res.json({ success: true });
    const tokenHash = hashToken(refresh_token);
    const tokenRecord = await Auth.checkRefreshToken(tokenHash);
    if (!tokenRecord) return res.json({ success: true });

    await Auth.revokeRefreshToken(tokenRecord.id_token);
    return res.json({ success: true, message: "Logout thành công" });
  } catch (error) {
    console.error("LOGOUT ERROR:", error);
    return res.json({ success: false });
  }
};

const revokeRefreshToken = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) return badRequest(res, "Refresh token không hợp lệ");

    const tokenRecord = await Auth.checkRefreshToken(hashToken(refresh_token));
    if (!tokenRecord) return res.json({ success: true });

    await Auth.revokeRefreshToken(tokenRecord.id);
    return res.json({ success: true, message: "Refresh token đã bị thu hồi" });
  } catch (error) {
    console.error("REVOKE REFRESH TOKEN ERROR:", error);
    return res.json({ success: false });
  }
};
const sendOtpToResetPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !isValidEmail(email)) {
      return badRequest(res, "Thiếu hoặc sai định dạng email/user_id");
    }

    const existedAuth = await Auth.checkEmail(email);

    if (!existedAuth) {
      return notFound(res, "Email không tồn tại hoặc chưa được kích hoạt");
    }

    if (existedAuth.email_verified) {
      const otp_code = generateOTP();

      await sendOTPEmail(email, otp_code);

      return ok(res, 201, {
        message: "OTP đã được gửi qua email",
        userId: existedAuth.id,
        otp_code: otp_code,
      });
    } else {
      return notFound(res, "Email chưa được kích hoạt");
    }
  } catch (error) {
    console.error("SEND OTP ERROR:", error);
    return serverError(res);
  }
};

const resetPassword = async (req, res) => {
  try {
    const { userId, newPassword, confirmPassword } = req.body;

    if (!newPassword || !confirmPassword) {
      return badRequest(res, "Thiếu mật khẩu");
    }

    if (newPassword !== confirmPassword) {
      return badRequest(res, "Mật khẩu xác nhận không khớp");
    }

    if (!isStrongPassword(newPassword)) {
      return badRequest(
        res,
        "Password phải có 1 ký tự hoa, 1 ký tự đặc biệt, ký tự thường"
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await Auth.resetPassword(userId, hashedPassword);

    return ok(res, 200, {
      message: "Đặt lại mật khẩu thành công",
    });
  } catch (error) {
    console.error("RESET PASSWORD ERROR:", error);
    return serverError(res);
  }
};
module.exports = {
  login,
  checkEmail,
  register,
  sendOtpToRegister,
  verifyOtp,
  checkRefreshToken,
  logout,
  revokeRefreshToken,
  sendOtpToResetPassword,
  resetPassword,
};
