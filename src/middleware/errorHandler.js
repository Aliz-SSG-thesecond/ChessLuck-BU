const logger = require("../logger");

function errorHandler(err, req, res, next) {
  logger.error({ err }, "request failed");
  if (res.headersSent) {
    return next(err);
  }
  req.flash("err_msg", "Something went wrong. Please try again.");
  return res.redirect("/");
}

module.exports = errorHandler;
