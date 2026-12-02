const session = require("express-session");
const MongoStore = require("connect-mongo");
const config = require("./config");

function createSessionMiddleware() {
  return session({
    secret: config.session.secret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: config.db.uri,
      ttl: 60 * 60 * 24,
    }),
    cookie: config.session.cookie,
  });
}

module.exports = { createSessionMiddleware };
