/**
 * QR Code Service
 * 
 * QR contains a SHORT-LIVED signed JWT.
 * The JWT contains a session token (opaque UUID), NOT the raw patient ID.
 * Patient identity is resolved server-side by looking up the session token.
 * 
 * Flow:
 *   1. Patient requests QR
 *   2. Server creates qr_sessions record mapping sessionToken -> patientId
 *   3. JWT signed with QR_JWT_SECRET, expires in QR_TOKEN_TTL_SECONDS
 *   4. JWT encoded as QR code and returned to patient
 *   5. Doctor scans QR, sends JWT to /api/v1/qr/scan
 *   6. Server validates JWT, looks up session, returns consent request
 *   7. Patient approves/rejects
 */

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const pool = require('../config/db');
const logger = require('../config/logger');

const QR_SECRET = process.env.QR_JWT_SECRET;
const QR_TTL = parseInt(process.env.QR_TOKEN_TTL_SECONDS || '300', 10);

/**
 * Generate a new QR code for a patient
 * @param {string} patientId - UUID from database
 * @returns {{ qrDataUrl: string, sessionToken: string, expiresAt: Date }}
 */
async function generateQRCode(patientId) {
  const sessionToken = crypto.randomUUID(); // opaque, no patient info
  const expiresAt = new Date(Date.now() + QR_TTL * 1000);

  // Store mapping in DB
  await pool.query(
    `INSERT INTO qr_sessions (session_token, patient_id, expires_at, is_used)
     VALUES ($1, $2, $3, false)`,
    [sessionToken, patientId, expiresAt]
  );

  // Sign JWT - contains ONLY the sessionToken, not patient ID
  const token = jwt.sign(
    {
      sub: sessionToken,       // session token, NOT patient ID
      type: 'qr_scan',
      iat: Math.floor(Date.now() / 1000),
    },
    QR_SECRET,
    { expiresIn: QR_TTL }
  );

  // Encode as QR code (data URL for display)
  const qrDataUrl = await QRCode.toDataURL(token, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 300,
  });

  return { qrDataUrl, sessionToken, expiresAt };
}

/**
 * Validate a scanned QR token
 * Returns the patient ID if valid, throws if expired/invalid/used
 * @param {string} token - JWT from QR scan
 * @returns {{ patientId: string, sessionToken: string }}
 */
async function validateQRToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, QR_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new Error('QR code has expired. Ask the patient to refresh it.');
    }
    throw new Error('Invalid QR code');
  }

  if (payload.type !== 'qr_scan') {
    throw new Error('Invalid token type');
  }

  const sessionToken = payload.sub;

  // Look up session in DB
  const result = await pool.query(
    `SELECT patient_id, expires_at, is_used 
     FROM qr_sessions 
     WHERE session_token = $1`,
    [sessionToken]
  );

  if (result.rows.length === 0) {
    throw new Error('QR session not found');
  }

  const session = result.rows[0];

  if (session.is_used) {
    logger.warn(`QR replay attempt for session ${sessionToken}`);
    throw new Error('QR code already used');
  }

  if (new Date(session.expires_at) < new Date()) {
    throw new Error('QR session expired');
  }

  // Mark as used (single-use enforcement)
  await pool.query(
    `UPDATE qr_sessions SET is_used = true WHERE session_token = $1`,
    [sessionToken]
  );

  return { patientId: session.patient_id, sessionToken };
}

/**
 * Cleanup expired QR sessions (run as cron job)
 */
async function cleanupExpiredSessions() {
  const result = await pool.query(
    `DELETE FROM qr_sessions WHERE expires_at < NOW()`
  );
  logger.info(`Cleaned up ${result.rowCount} expired QR sessions`);
}

module.exports = {
  generateQRCode,
  validateQRToken,
  cleanupExpiredSessions,
};
