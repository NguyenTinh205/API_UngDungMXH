const { badRequest } = require("../utils/response");
const { isValidEmail } = require("../utils/validators");

module.exports = (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return badRequest(res, "Email hoặc mật khẩu không được trống");
  }

  if (!isValidEmail(email)) {
    return badRequest(res, "Email có định dạng không hợp lệ");
  }

  return next();
};
