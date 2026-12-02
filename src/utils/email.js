const nodemailer = require("nodemailer");
const config = require("../config");
const logger = require("../logger");

function transport() {
  if (!config.email.user || !config.email.pass) return null;
  return nodemailer.createTransport({
    service: "Gmail",
    auth: {
      user: config.email.user,
      pass: config.email.pass,
    },
  });
}

async function send(mailOptions) {
  const smtp = transport();
  if (!smtp) {
    logger.info({ to: mailOptions.to, subject: mailOptions.subject }, "email skipped; no mailbox configured");
    return;
  }
  await smtp.sendMail(mailOptions);
}

function shell(title, body) {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>${title}</title></head>
<body style="font-family: Georgia, serif; background:#111827; margin:0; padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#fafafa;border-radius:10px;overflow:hidden;">
    <div style="background:#60a5fa;color:white;padding:20px;text-align:center;"><h1 style="margin:0;">${title}</h1></div>
    <div style="padding:28px;line-height:1.6;color:#333;">${body}</div>
    <div style="text-align:center;padding:14px;font-size:12px;color:#777;">ChessLuck</div>
  </div>
</body>
</html>`;
}

function recoverypassword(link, user) {
  return send({
    to: user.email,
    from: "ChessLuck Support",
    subject: "Password recovery",
    html: shell(
      "Password Reset",
      `<p>Hello,</p>
       <p>We received a request to reset your password.</p>
       <p><a href="${link}">Reset password</a></p>
       <p>If you did not request this, you can ignore this email.</p>`
    ),
  });
}

function passwordchanged(user) {
  return send({
    to: user.email,
    from: "ChessLuck Support",
    subject: "Password changed",
    html: shell(
      "Password Changed",
      `<p>Hello ${user.username},</p><p>Your password has been changed.</p>`
    ),
  });
}

function sendVerification(link, user) {
  return send({
    to: user.email,
    from: "ChessLuck Support",
    subject: "Verify your ChessLuck email",
    html: shell(
      "Verify your email",
      `<p>Hello ${user.username},</p>
       <p>Confirm this address to sign in.</p>
       <p><a href="${link}">Verify email</a></p>`
    ),
  });
}

module.exports = { recoverypassword, passwordchanged, sendVerification };
