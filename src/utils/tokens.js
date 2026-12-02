const crypto = require("crypto");

const HOUR_MS = 60 * 60 * 1000;

function randomToken() {
  return crypto.randomBytes(32).toString("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

module.exports = { randomToken, hashToken, HOUR_MS };
