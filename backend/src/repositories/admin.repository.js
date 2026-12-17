'use strict';

const { query } = require('../config/database');

async function findByEmail(email) {
  const rows = await query('SELECT * FROM admins WHERE email = ? AND deleted_at IS NULL LIMIT 1', [email]);
  return rows[0] || null;
}

async function findById(id) {
  const rows = await query('SELECT * FROM admins WHERE id = ? AND deleted_at IS NULL LIMIT 1', [id]);
  return rows[0] || null;
}

async function touchLastLogin(id) {
  await query('UPDATE admins SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [id]);
}

/** Truncated to whole seconds so it compares cleanly with JWT `iat`. */
async function updatePassword(id, passwordHash) {
  await query('UPDATE admins SET password_hash = ?, password_changed_at = UTC_TIMESTAMP() WHERE id = ?', [passwordHash, id]);
}

// ---------- Password reset tokens (only a SHA-256 hash of the token is stored) ----------
async function createResetToken(adminId, tokenHash, minutes) {
  // One live token per admin: older unused tokens stop working.
  await query('UPDATE admin_password_resets SET used_at = UTC_TIMESTAMP() WHERE admin_id = ? AND used_at IS NULL', [adminId]);
  await query(
    'INSERT INTO admin_password_resets (admin_id, token_hash, expires_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ? MINUTE)',
    [adminId, tokenHash, minutes]
  );
}

async function findValidResetToken(tokenHash) {
  const rows = await query(
    `SELECT r.id, r.admin_id FROM admin_password_resets r
     JOIN admins a ON a.id = r.admin_id AND a.deleted_at IS NULL AND a.is_active = 1
     WHERE r.token_hash = ? AND r.used_at IS NULL AND r.expires_at > UTC_TIMESTAMP() LIMIT 1`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function markResetTokenUsed(id) {
  await query('UPDATE admin_password_resets SET used_at = UTC_TIMESTAMP() WHERE id = ?', [id]);
}

module.exports = { findByEmail, findById, touchLastLogin, updatePassword, createResetToken, findValidResetToken, markResetTokenUsed };
