/**
 * OTP Service
 * 6-digit numeric OTP for password reset
 * Time-bound, rate-limited, single-use
 */

const crypto = require('crypto');
const nodemailer = require('nodemailer');
const pool = require('../config/db');
const logger = require('../config/logger');

const OTP_TTL = parseInt(process.env.OTP_TTL_MINUTES || '10', 10);
const OTP_MAX_ATTEMPTS = parseInt(process.env.OTP_MAX_ATTEMPTS || '3', 10);

function generateOTP() {
  // Cryptographically secure 6-digit OTP
  const buffer = crypto.randomBytes(4);
  const num = buffer.readUInt32BE(0) % 1000000;
  return num.toString().padStart(6, '0');
}

async function sendOTPEmail(email, otp) {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT, 10),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: `"Healthcare MVP" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'Your Password Reset OTP',
    text: `Your OTP is: ${otp}\n\nThis code expires in ${OTP_TTL} minutes.\nDo not share this code with anyone.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 400px; margin: 0 auto;">
        <h2>Password Reset</h2>
        <p>Your one-time password:</p>
        <div style="background: #f0f0f0; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 8px; border-radius: 8px;">
          ${otp}
        </div>
        <p style="color: #666; font-size: 12px; margin-top: 20px;">
          Expires in ${OTP_TTL} minutes. Do not share this code.
        </p>
      </div>
    `,
  });
}

/**
 * Create and send OTP for password reset
 * @param {string} email
 */
async function createAndSendOTP(email) {
  // Check if user exists
  const userResult = await pool.query(
    `SELECT id FROM users WHERE email = $1 AND is_active = true`,
    [email]
  );

  // IMPORTANT: Don't reveal if email exists (security)
  if (userResult.rows.length === 0) {
    // Silent return to prevent email enumeration
    logger.info(`OTP requested for non-existent email (silenced): ${email}`);
    return;
  }

  // Invalidate any existing OTPs for this email
  await pool.query(
    `UPDATE otp_requests SET is_used = true 
     WHERE email = $1 AND is_used = false`,
    [email]
  );

  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + OTP_TTL * 60 * 1000);

  // Hash the OTP before storing (never store plaintext OTP)
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

  await pool.query(
    `INSERT INTO otp_requests (email, otp_hash, expires_at, attempts, is_used)
     VALUES ($1, $2, $3, 0, false)`,
    [email, otpHash, expiresAt]
  );

  await sendOTPEmail(email, otp);
  logger.info(`OTP sent to ${email}`);
}

/**
 * Verify an OTP
 * @param {string} email
 * @param {string} otp
 * @returns {boolean}
 */
async function verifyOTP(email, otp) {
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

  const result = await pool.query(
    `SELECT id, otp_hash, expires_at, attempts, is_used
     FROM otp_requests
     WHERE email = $1 AND is_used = false
     ORDER BY created_at DESC
     LIMIT 1`,
    [email]
  );

  if (result.rows.length === 0) {
    throw new Error('No active OTP found');
  }

  const record = result.rows[0];

  // Increment attempt counter first (prevents brute force)
  await pool.query(
    `UPDATE otp_requests SET attempts = attempts + 1 WHERE id = $1`,
    [record.id]
  );

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await pool.query(
      `UPDATE otp_requests SET is_used = true WHERE id = $1`,
      [record.id]
    );
    throw new Error('Maximum OTP attempts exceeded. Request a new code.');
  }

  if (new Date(record.expires_at) < new Date()) {
    throw new Error('OTP has expired');
  }

  // Constant-time comparison to prevent timing attacks
  const expectedBuffer = Buffer.from(record.otp_hash, 'hex');
  const actualBuffer = Buffer.from(otpHash, 'hex');

  if (
    expectedBuffer.length !== actualBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, actualBuffer)
  ) {
    throw new Error('Invalid OTP');
  }

  // Mark as used (single use)
  await pool.query(
    `UPDATE otp_requests SET is_used = true WHERE id = $1`,
    [record.id]
  );

  return true;
}

module.exports = { createAndSendOTP, verifyOTP };
