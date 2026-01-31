const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_+=\-]).{8,}$/;

const isValidEmail = (email) => Boolean(email && EMAIL_REGEX.test(String(email).trim()));

const isStrongPassword = (password) =>
  Boolean(password && STRONG_PASSWORD_REGEX.test(String(password)));

module.exports = {
  EMAIL_REGEX,
  STRONG_PASSWORD_REGEX,
  isValidEmail,
  isStrongPassword,
};
