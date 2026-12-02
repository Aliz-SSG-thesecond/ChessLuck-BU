const User = require("../models/User");
const logger = require("../logger");
const { randomToken, hashToken, HOUR_MS } = require("../utils/tokens");
const { sendVerification, recoverypassword, passwordchanged } = require("../utils/email");
const {
  signupSchema,
  recoverySchema,
  resetSchema,
  changePasswordSchema,
  firstError,
} = require("../validation/schemas");

const GENERIC = "Something went wrong. Please try again.";

function baseUrl(req) {
  const proto = req.get("x-forwarded-proto") || req.protocol;
  return `${proto}://${req.get("host")}`;
}

exports.showLoginForm = (req, res) => res.render("login");
exports.showDashboard = async (req, res) => {
  try {
    const Decks = require("../models/decks");
    const decks = await Decks.find();
    res.render("dashboard", { user: req.user, decks });
  } catch (err) {
    logger.error({ err }, "dashboard failed");
    res.render("dashboard", { user: req.user, decks: [] });
  }
};
exports.showRecoveryForm = (req, res) => res.render("recovery");
exports.showChangePasswordForm = (req, res) => res.render("chngpass");

exports.showResetForm = (req, res) => {
  User.findOne({
    resetPasswordToken: hashToken(req.params.token),
    resetPasswordExpires: { $gt: Date.now() },
  })
    .then((user) => {
      if (!user) {
        req.flash("err_msg", "This link has expired.");
        return res.redirect("/auth/recovery");
      }
      return res.render("newpass", { token: req.params.token });
    })
    .catch((err) => {
      logger.error({ err }, "reset form failed");
      req.flash("err_msg", GENERIC);
      res.redirect("/auth/recovery");
    });
};

exports.registerUser = (req, res, next) => {
  const parsed = firstError(signupSchema, req.body);
  if (parsed.error) {
    req.flash("err_msg", parsed.error);
    return res.redirect("/auth/login");
  }

  const { username, email, password } = parsed.value;
  User.register({ username, email, emailVerified: false }, password, (err, user) => {
    if (err) {
      logger.error({ err }, "registration failed");
      req.flash("err_msg", "Could not create that account. Check the username and email.");
      return res.redirect("/auth/login");
    }

    const token = randomToken();
    user.emailVerifyToken = hashToken(token);
    user.emailVerifyExpires = new Date(Date.now() + HOUR_MS);
    user
      .save()
      .then(() => sendVerification(`${baseUrl(req)}/auth/verify/${token}`, user))
      .then(() => {
        req.flash("success_msg", "Account created. Check your email to verify it before logging in.");
        res.redirect("/auth/login");
      })
      .catch((saveErr) => {
        logger.error({ err: saveErr }, "verification email failed");
        req.flash("err_msg", GENERIC);
        res.redirect("/auth/login");
      });
  });
};

exports.verifyEmail = async (req, res) => {
  try {
    const user = await User.findOne({
      emailVerifyToken: hashToken(req.params.token),
      emailVerifyExpires: { $gt: new Date() },
    });
    if (!user) {
      req.flash("err_msg", "This verification link has expired.");
      return res.redirect("/auth/login");
    }
    user.emailVerified = true;
    user.emailVerifyToken = undefined;
    user.emailVerifyExpires = undefined;
    await user.save();
    req.flash("success_msg", "Email verified. You can log in.");
    return res.redirect("/auth/login");
  } catch (err) {
    logger.error({ err }, "verify email failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/auth/login");
  }
};

exports.resendVerification = async (req, res) => {
  const parsed = firstError(recoverySchema, req.body);
  if (parsed.error) {
    req.flash("err_msg", parsed.error);
    return res.redirect("/auth/login");
  }
  try {
    const user = await User.findOne({ email: parsed.value.email.toLowerCase(), emailVerified: false });
    if (user) {
      const token = randomToken();
      user.emailVerifyToken = hashToken(token);
      user.emailVerifyExpires = new Date(Date.now() + HOUR_MS);
      await user.save();
      await sendVerification(`${baseUrl(req)}/auth/verify/${token}`, user);
    }
    req.flash("success_msg", "If an unverified account exists, we sent a new link.");
    return res.redirect("/auth/login");
  } catch (err) {
    logger.error({ err }, "resend verification failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/auth/login");
  }
};

exports.logoutUser = (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.flash("success_msg", "Logged out.");
    return res.redirect("/auth/login");
  });
};

exports.sendRecoveryEmail = async (req, res) => {
  const parsed = firstError(recoverySchema, req.body);
  if (parsed.error) {
    req.flash("err_msg", parsed.error);
    return res.redirect("/auth/recovery");
  }

  try {
    const user = await User.findOne({ email: parsed.value.email.toLowerCase() });
    if (user) {
      const token = randomToken();
      user.resetPasswordToken = hashToken(token);
      user.resetPasswordExpires = new Date(Date.now() + HOUR_MS);
      await user.save();
      await recoverypassword(`${baseUrl(req)}/auth/reset/${token}`, user);
    }
    req.flash("success_msg", "If an account exists, we sent a recovery link.");
    return res.redirect("/auth/recovery");
  } catch (err) {
    logger.error({ err }, "recovery email failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/auth/recovery");
  }
};

exports.resetPassword = async (req, res) => {
  const parsed = firstError(resetSchema, req.body);
  if (parsed.error) {
    req.flash("err_msg", parsed.error);
    return res.redirect(`/auth/reset/${req.params.token}`);
  }

  try {
    const user = await User.findOne({
      resetPasswordToken: hashToken(req.params.token),
      resetPasswordExpires: { $gt: new Date() },
    });
    if (!user) {
      req.flash("err_msg", "This link has expired.");
      return res.redirect("/auth/recovery");
    }

    await new Promise((resolve, reject) => {
      user.setPassword(parsed.value.password, (err) => (err ? reject(err) : resolve()));
    });
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    await passwordchanged(user);
    req.flash("success_msg", "Password changed. You can log in.");
    return res.redirect("/auth/login");
  } catch (err) {
    logger.error({ err }, "reset password failed");
    req.flash("err_msg", GENERIC);
    return res.redirect("/auth/recovery");
  }
};

exports.changePassword = async (req, res) => {
  const parsed = firstError(changePasswordSchema, req.body);
  if (parsed.error) {
    req.flash("err_msg", parsed.error);
    return res.redirect("/auth/changepassword");
  }

  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      req.flash("err_msg", GENERIC);
      return res.redirect("/auth/login");
    }
    await new Promise((resolve, reject) => {
      user.changePassword(parsed.value.currentPassword, parsed.value.newPassword, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    req.flash("success_msg", "Password changed.");
    return res.redirect("/auth/dashboard");
  } catch (err) {
    logger.error({ err }, "change password failed");
    req.flash("err_msg", "Current password is incorrect, or the new password was rejected.");
    return res.redirect("/auth/changepassword");
  }
};
