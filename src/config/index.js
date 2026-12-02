const dotenv = require("dotenv");

dotenv.config();

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

const env = process.env.NODE_ENV || "development";

const config = {
  app: {
    port: Number(process.env.PORT) || 5000,
    env,
  },
  session: {
    secret: required("SESSION_SECRET"),
    cookie: {
      // Set SESSION_COOKIE_SECURE=true when serving over HTTPS.
      secure: process.env.SESSION_COOKIE_SECURE === "true",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24,
    },
  },
  db: {
    uri: required("DATABASE_LOCAL"),
  },
  email: {
    user: process.env.Gmail_Email || "",
    pass: process.env.Gmail_Password || "",
  },
};

module.exports = config;
