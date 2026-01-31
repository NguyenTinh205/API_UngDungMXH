const crypto = require("crypto");

function generateRandomToken() {
  return crypto.randomBytes(64).toString("hex");
}

module.exports = { generateRandomToken };