const { badRequest } = require("../utils/response");
const { isValidEmail, isStrongPassword } = require("../utils/validators");

module.exports = (req, res, next) => {
  const { full_name, birthday, email, password } = req.body;

  if (!full_name || String(full_name).trim().length < 3) {
    return badRequest(res, "Họ tên không hợp lệ");
  }

  if (!birthday) {
    return badRequest(res, "Ngày sinh không được để trống");
  }

  if (!isValidEmail(email)) {
    return badRequest(res, "Email không hợp lệ");
  }

  if (!isStrongPassword(password)) {
    return badRequest(
      res,
      "Mật khẩu phải ≥ 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt"
    );
  }

  return next();
};
