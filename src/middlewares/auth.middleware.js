const { unauthorized } = require("../utils/response");
const { verifyAccessToken } = require("../utils/jwt");

module.exports = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return unauthorized(res, "Chưa đăng nhập");

  const [, token] = authHeader.split(" ");
  if (!token) return unauthorized(res, "Token không hợp lệ");

  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch (err) {
    return unauthorized(res, "Token không tồn tại");
  }
};
