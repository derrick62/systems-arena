/**
 * emailService.js
 * ---------------
 * Minimal transactional email adapter.
 *
 * Development/test mode logs email payloads so local password-reset flows work
 * without an SMTP/API account. Production should configure a real provider.
 */

const logger = require("../config/logger");

const APP_NAME = process.env.APP_NAME || "Systems Arena";
const FROM_EMAIL =
  process.env.PASSWORD_RESET_FROM_EMAIL || process.env.FROM_EMAIL || "no-reply@systems-arena.local";
const EMAIL_PROVIDER =
  process.env.EMAIL_PROVIDER || (process.env.NODE_ENV === "production" ? "resend" : "console");
const RESEND_API_URL = "https://api.resend.com/emails";

const buildPasswordResetText = ({ username, resetLink, expiresMinutes }) =>
  [
    `Hi ${username || "there"},`,
    "",
    `We received a request to reset your ${APP_NAME} password.`,
    `Use this link within ${expiresMinutes} minutes:`,
    resetLink,
    "",
    "If you did not request this, you can ignore this email.",
  ].join("\n");

const buildPasswordResetHtml = ({ username, resetLink, expiresMinutes }) => `
  <p>Hi ${username || "there"},</p>
  <p>We received a request to reset your ${APP_NAME} password.</p>
  <p><a href="${resetLink}">Reset your password</a></p>
  <p>This link expires in ${expiresMinutes} minutes.</p>
  <p>If you did not request this, you can ignore this email.</p>
`;

const sendViaConsole = async (payload) => {
  logger.info(
    {
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
    },
    "Transactional email console delivery",
  );
};

const sendViaResend = async (payload) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is required when EMAIL_PROVIDER=resend");
  }

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: payload.from,
      to: [payload.to],
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Resend email failed with ${response.status}: ${body}`);
  }
};

const sendEmail = async (payload) => {
  if (EMAIL_PROVIDER === "console") {
    await sendViaConsole(payload);
    return;
  }

  if (EMAIL_PROVIDER === "resend") {
    await sendViaResend(payload);
    return;
  }

  throw new Error(`Unsupported EMAIL_PROVIDER: ${EMAIL_PROVIDER}`);
};

const sendPasswordResetEmail = async ({ to, username, resetLink, expiresMinutes }) => {
  await sendEmail({
    from: `${APP_NAME} <${FROM_EMAIL}>`,
    to,
    subject: `Reset your ${APP_NAME} password`,
    text: buildPasswordResetText({ username, resetLink, expiresMinutes }),
    html: buildPasswordResetHtml({ username, resetLink, expiresMinutes }),
  });
};

const sendVerificationEmail = async ({ to, username, verifyLink }) => {
  await sendEmail({
    from: `${APP_NAME} <${FROM_EMAIL}>`,
    to,
    subject: `Verify your ${APP_NAME} email`,
    text: `Hi ${username || "there"},\n\nVerify your email address using this link:\n${verifyLink}\n\nIf you did not create this account, ignore this email.`,
    html: `<p>Hi ${username || "there"},</p><p><a href="${verifyLink}">Verify your email address</a></p><p>If you did not create this account, ignore this email.</p>`,
  });
};

const sendEmailChangeVerificationEmail = async ({
  to,
  username,
  verifyLink,
}) => {
  await sendEmail({
    from: `${APP_NAME} <${FROM_EMAIL}>`,
    to,
    subject: `Confirm your new ${APP_NAME} email`,
    text: `Hi ${username || "there"},\n\nConfirm this email address using the link below:\n${verifyLink}\n\nIf you did not request this change, do not use the link and secure your account.`,
    html: `<p>Hi ${username || "there"},</p><p><a href="${verifyLink}">Confirm this email address</a></p><p>If you did not request this change, do not use the link and secure your account.</p>`,
  });
};

module.exports = {
  sendEmailChangeVerificationEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
};
