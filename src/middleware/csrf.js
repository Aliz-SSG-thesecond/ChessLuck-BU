const crypto = require("crypto");

function ensureCsrf(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

function verifyCsrf(req, res, next) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return next();
  }

  const sent = req.body && req.body._csrf;
  if (!sent || sent !== req.session.csrfToken) {
    req.flash("err_msg", "Invalid or missing form token. Please try again.");
    const back = req.get("Referer");
    return res.redirect(back || "/");
  }
  next();
}

module.exports = { ensureCsrf, verifyCsrf };
