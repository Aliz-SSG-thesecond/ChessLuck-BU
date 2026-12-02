const express = require("express");
const path = require("path");
const bodyParser = require("body-parser");
const flash = require("connect-flash");
const passport = require("passport");
const localStrategy = require("passport-local").Strategy;

const router = require("./src/routes/index.js");
const User = require("./src/models/User");
const { ensureCsrf, verifyCsrf } = require("./src/middleware/csrf");
const errorHandler = require("./src/middleware/errorHandler");

// Passport strategies are registered once, independent of app instances.
passport.use(new localStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// Build the Express app. The session middleware is passed in so the same
// instance can be shared with Socket.IO (requirement: authenticated sockets).
function createApp(sessionMiddleware) {
  const app = express();

  // Session must be mounted before flash, passport and CSRF.
  app.use(sessionMiddleware);
  app.use(flash());

  app.use((req, res, next) => {
    res.locals.success_msg = req.flash("success_msg");
    res.locals.err_msg = req.flash("err_msg");
    res.locals.error = req.flash("error");
    next();
  });

  // CSRF: issue a token into res.locals, verify it on state-changing requests.
  app.use(ensureCsrf);
  app.use(bodyParser.urlencoded({ extended: true }));
  app.use(verifyCsrf);

  app.set("views", path.join(__dirname, "/src/views/layouts"));
  app.set("view engine", "ejs");

  app.use(express.static("public"));

  app.use(passport.initialize());
  app.use(passport.session());

  app.use(router);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
