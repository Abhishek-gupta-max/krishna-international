'use strict';

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const adminRepository = require('../repositories/admin.repository');
const { mapAdmin } = require('../models');
const mail = require('./mail.service');
const logger = require('../config/logger');

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

// Used to keep response time constant when the email does not exist (prevents user enumeration by timing).
let dummyHash;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash('timing-equaliser', env.bcryptRounds));

function signToken(admin) {
  return jwt.sign({ sub: admin.id, role: admin.role }, env.jwt.secret, {
    algorithm: 'HS256',
    expiresIn: env.jwt.expiresIn,
  });
}

function decodeExpiry(token) {
  const { exp } = jwt.decode(token);
  return new Date(exp * 1000).toISOString();
}

async function login(email, password) {
  const admin = await adminRepository.findByEmail(email);
  const valid = await bcrypt.compare(password, admin ? admin.password_hash : await getDummyHash());
  if (!admin || !valid) throw ApiError.unauthorized('Incorrect email or password.');
  if (!admin.is_active) throw ApiError.forbidden('This account has been disabled.');

  await adminRepository.touchLastLogin(admin.id);
  const token = signToken(admin);
  return { token, expiresAt: decodeExpiry(token), admin: mapAdmin(admin) };
}

async function me(adminId) {
  const admin = await adminRepository.findById(adminId);
  if (!admin) throw ApiError.notFound('Admin not found.');
  return mapAdmin(admin);
}

async function changePassword(adminId, currentPassword, newPassword) {
  const admin = await adminRepository.findById(adminId);
  if (!admin) throw ApiError.notFound('Admin not found.');
  const valid = await bcrypt.compare(currentPassword, admin.password_hash);
  if (!valid) throw ApiError.unprocessable('Current password is incorrect.', [{ field: 'currentPassword', message: 'Current password is incorrect' }]);

  const hash = await bcrypt.hash(newPassword, env.bcryptRounds);
  await adminRepository.updatePassword(adminId, hash);

  // Issue a fresh token one second after the change so this session stays valid while others are revoked.
  await new Promise((r) => setTimeout(r, 1000));
  const token = signToken(admin);
  return { token, expiresAt: decodeExpiry(token) };
}

/**
 * Start a password reset. Always resolves the same way whether or not the email exists,
 * so the endpoint cannot be used to discover admin accounts.
 */
async function requestPasswordReset(email) {
  const admin = await adminRepository.findByEmail(email);
  if (!admin || !admin.is_active) return;

  const token = crypto.randomBytes(32).toString('hex');
  await adminRepository.createResetToken(admin.id, sha256(token), env.passwordResetMinutes);
  const link = `${env.appUrl}/admin/reset-password?token=${token}`;

  try {
    const sent = await mail.send({
      to: admin.email,
      subject: 'Reset your Krishna International admin password',
      text:
        `Hello ${admin.name},\n\nA password reset was requested for your admin account.\n` +
        `Open this link within ${env.passwordResetMinutes} minutes to choose a new password:\n${link}\n\n` +
        'If you did not request this, you can ignore this email — your password will not change.',
      html:
        `<p>Hello ${admin.name.replace(/[<>&]/g, '')},</p><p>A password reset was requested for your admin account.</p>` +
        `<p><a href="${link}">Choose a new password</a> (valid for ${env.passwordResetMinutes} minutes)</p>` +
        '<p>If you did not request this, you can ignore this email — your password will not change.</p>',
    });
    // Without SMTP in development, show the link in the server log so the flow can be tested.
    if (!sent && !env.isProduction) logger.warn(`[dev] Password reset link for ${admin.email}: ${link}`);
  } catch (e) {
    logger.error(`Password reset email failed for admin ${admin.id}: ${e.message}`);
  }
}

async function resetPassword(token, newPassword) {
  const row = await adminRepository.findValidResetToken(sha256(token));
  if (!row) throw ApiError.unprocessable('This reset link is invalid or has expired. Please request a new one.', [{ field: 'token', message: 'Invalid or expired link' }]);
  const hash = await bcrypt.hash(newPassword, env.bcryptRounds);
  await adminRepository.updatePassword(row.admin_id, hash); // also revokes existing sessions
  await adminRepository.markResetTokenUsed(row.id);
}

module.exports = { login, me, changePassword, requestPasswordReset, resetPassword };
