'use strict';

const nodemailer = require('nodemailer');
const env = require('../config/env');
const logger = require('../config/logger');

let transporter = null;

/** True when SMTP settings are present in the environment. */
function isConfigured() {
  return Boolean(env.smtp.host && env.smtp.from);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

/**
 * Send a plain-text + HTML email. Returns false (and logs) when SMTP is not configured,
 * so callers can respond the same way either way.
 */
async function send({ to, subject, text, html }) {
  if (!isConfigured()) {
    logger.warn(`Email not sent (SMTP not configured): "${subject}" to ${to}`);
    return false;
  }
  await getTransporter().sendMail({ from: env.smtp.from, to, subject, text, html });
  return true;
}

module.exports = { send, isConfigured };
