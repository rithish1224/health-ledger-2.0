/**
 * Consent Controller
 * 
 * Consent Workflow:
 * 1. Doctor scans patient QR → creates consent_request
 * 2. Patient sees pending request → approves or rejects
 * 3. If approved, doctor gets time-limited access to records
 * 4. Patient can revoke at any time
 * 5. Access logged on every record view
 */

const pool = require('../config/db');
const { validateQRToken } = require('../services/qr.service');
const { logAccess } = require('../middleware/accessLog.middleware');
const logger = require('../config/logger');

// ─── Doctor: Initiate consent request via QR scan ─────────────────────────

async function initiateConsentRequest(req, res) {
  const { token, requestType } = req.validated.body;
  const doctorId = req.user.id;

  try {
    const { patientId, sessionToken } = await validateQRToken(token);

    // Get patient info (non-sensitive, for doctor to confirm identity)
    const patientResult = await pool.query(
      `SELECT u.full_name, u.id
       FROM users u WHERE u.id = $1`,
      [patientId]
    );

    if (patientResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Patient not found' });
    }

    // Create pending consent request
    const consentResult = await pool.query(
      `INSERT INTO consent_requests 
       (patient_id, doctor_id, request_type, status, qr_session_token)
       VALUES ($1, $2, $3, 'pending', $4)
       RETURNING id, created_at`,
      [patientId, doctorId, requestType, sessionToken]
    );

    await logAccess(req, 'CONSENT_REQUEST_INITIATED', 'patient', patientId, {
      consentRequestId: consentResult.rows[0].id,
      requestType,
    });

    return res.status(201).json({
      success: true,
      message: 'Consent request sent to patient',
      data: {
        consentRequestId: consentResult.rows[0].id,
        patientName: patientResult.rows[0].full_name,
        status: 'pending',
      },
    });
  } catch (err) {
    logger.error('QR scan error', err);
    return res.status(400).json({ success: false, error: err.message });
  }
}

// ─── Patient: Get pending consent requests ────────────────────────────────

async function getPendingRequests(req, res) {
  const patientId = req.user.id;

  const result = await pool.query(
    `SELECT cr.id, cr.request_type, cr.created_at,
            u.full_name AS doctor_name, u.email AS doctor_email,
            dp.specialty, dp.hospital_name
     FROM consent_requests cr
     JOIN users u ON u.id = cr.doctor_id
     LEFT JOIN doctor_profiles dp ON dp.user_id = cr.doctor_id
     WHERE cr.patient_id = $1 AND cr.status = 'pending'
       AND cr.created_at > NOW() - INTERVAL '30 minutes'
     ORDER BY cr.created_at DESC`,
    [patientId]
  );

  return res.status(200).json({ success: true, data: result.rows });
}

// ─── Patient: Approve or reject consent ──────────────────────────────────

async function respondToConsent(req, res) {
  const patientId = req.user.id;
  const { consentRequestId, decision, accessLevel, expiresInHours } = req.validated.body;

  try {
    // Verify the consent request belongs to this patient
    const requestResult = await pool.query(
      `SELECT id, doctor_id, status 
       FROM consent_requests 
       WHERE id = $1 AND patient_id = $2`,
      [consentRequestId, patientId]
    );

    if (requestResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Consent request not found' });
    }

    if (requestResult.rows[0].status !== 'pending') {
      return res.status(409).json({ success: false, error: 'Request already responded to' });
    }

    const doctorId = requestResult.rows[0].doctor_id;

    if (decision === 'rejected') {
      await pool.query(
        `UPDATE consent_requests SET status = 'rejected', responded_at = NOW() WHERE id = $1`,
        [consentRequestId]
      );

      await logAccess(req, 'CONSENT_REJECTED', 'consent_request', consentRequestId);

      return res.status(200).json({ success: true, message: 'Access rejected' });
    }

    // Approved: create active consent grant
    const expiresAt = new Date(Date.now() + (expiresInHours || 24) * 60 * 60 * 1000);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `UPDATE consent_requests SET status = 'approved', responded_at = NOW() WHERE id = $1`,
        [consentRequestId]
      );

      await client.query(
        `INSERT INTO consent_grants 
         (patient_id, doctor_id, consent_request_id, access_level, expires_at, is_active)
         VALUES ($1, $2, $3, $4, $5, true)
         ON CONFLICT (patient_id, doctor_id) 
         DO UPDATE SET access_level = $4, expires_at = $5, is_active = true, updated_at = NOW()`,
        [patientId, doctorId, consentRequestId, accessLevel || 'full', expiresAt]
      );

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    await logAccess(req, 'CONSENT_APPROVED', 'consent_request', consentRequestId, {
      accessLevel,
      expiresAt,
    });

    return res.status(200).json({
      success: true,
      message: 'Access granted',
      data: { expiresAt, accessLevel: accessLevel || 'full' },
    });
  } catch (err) {
    logger.error('Consent response error', err);
    return res.status(500).json({ success: false, error: 'Failed to process consent' });
  }
}

// ─── Patient: Revoke doctor access ────────────────────────────────────────

async function revokeAccess(req, res) {
  const patientId = req.user.id;
  const { doctorId } = req.params;

  const result = await pool.query(
    `UPDATE consent_grants SET is_active = false, revoked_at = NOW()
     WHERE patient_id = $1 AND doctor_id = $2 AND is_active = true
     RETURNING id`,
    [patientId, doctorId]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ success: false, error: 'No active access grant found' });
  }

  await logAccess(req, 'CONSENT_REVOKED', 'consent_grant', doctorId);

  return res.status(200).json({ success: true, message: 'Access revoked successfully' });
}

// ─── Patient: View active consent grants ─────────────────────────────────

async function getActiveGrants(req, res) {
  const patientId = req.user.id;

  const result = await pool.query(
    `SELECT cg.id, cg.access_level, cg.expires_at, cg.created_at,
            u.full_name AS doctor_name, u.email AS doctor_email,
            dp.specialty, dp.hospital_name
     FROM consent_grants cg
     JOIN users u ON u.id = cg.doctor_id
     LEFT JOIN doctor_profiles dp ON dp.user_id = cg.doctor_id
     WHERE cg.patient_id = $1 AND cg.is_active = true AND cg.expires_at > NOW()
     ORDER BY cg.created_at DESC`,
    [patientId]
  );

  return res.status(200).json({ success: true, data: result.rows });
}

// ─── Helper: Check if doctor has consent ─────────────────────────────────

async function checkDoctorConsent(doctorId, patientId) {
  const result = await pool.query(
    `SELECT id, access_level 
     FROM consent_grants 
     WHERE doctor_id = $1 AND patient_id = $2 
       AND is_active = true AND expires_at > NOW()`,
    [doctorId, patientId]
  );

  return result.rows[0] || null;
}

module.exports = {
  initiateConsentRequest,
  getPendingRequests,
  respondToConsent,
  revokeAccess,
  getActiveGrants,
  checkDoctorConsent,
};
