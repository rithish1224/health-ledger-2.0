/**
 * Patient Records Controller
 * All PHI is encrypted at rest using AES-256-GCM + RSA-2048 key wrapping
 */

const pool = require('../config/db');
const { encryptRecord, decryptRecord } = require('../services/encryption.service');
const { checkDoctorConsent } = require('./consent.controller');
const { logAccess } = require('../middleware/accessLog.middleware');
const logger = require('../config/logger');

// ─── Patient: Get own records ─────────────────────────────────────────────

async function getOwnRecords(req, res) {
  const patientId = req.user.id;

  const result = await pool.query(
    `SELECT id, record_type, encrypted_data, wrapped_key, created_at, updated_at,
            created_by_id,
            (SELECT full_name FROM users WHERE id = created_by_id) AS created_by_name
     FROM medical_records
     WHERE patient_id = $1 AND is_deleted = false
     ORDER BY created_at DESC`,
    [patientId]
  );

  // Decrypt records for patient's own viewing
  const records = result.rows.map((row) => {
    try {
      const decrypted = decryptRecord({
        encryptedData: row.encrypted_data,
        wrappedKey: row.wrapped_key,
      });
      return {
        id: row.id,
        recordType: row.record_type,
        data: JSON.parse(decrypted.toString('utf8')),
        createdAt: row.created_at,
        createdByName: row.created_by_name,
      };
    } catch (err) {
      logger.error(`Failed to decrypt record ${row.id}`, err);
      return { id: row.id, recordType: row.record_type, data: null, error: 'Decryption failed' };
    }
  });

  await logAccess(req, 'VIEW_OWN_RECORDS', 'patient', patientId);

  return res.status(200).json({ success: true, data: records });
}

// ─── Doctor: View patient records (requires consent) ─────────────────────

async function getDoctorViewRecords(req, res) {
  const doctorId = req.user.id;
  const { patientId } = req.params;

  // Verify consent
  const consent = await checkDoctorConsent(doctorId, patientId);

  if (!consent) {
    await logAccess(req, 'UNAUTHORIZED_RECORD_ACCESS_ATTEMPT', 'patient', patientId);
    return res.status(403).json({
      success: false,
      error: 'No active consent from patient. Request access first.',
    });
  }

  // Filter by access level
  let recordTypeFilter = '';
  if (consent.access_level === 'appointments_only') {
    recordTypeFilter = `AND record_type = 'appointment'`;
  } else if (consent.access_level === 'prescriptions_only') {
    recordTypeFilter = `AND record_type = 'prescription'`;
  }

  const result = await pool.query(
    `SELECT id, record_type, encrypted_data, wrapped_key, created_at
     FROM medical_records
     WHERE patient_id = $1 AND is_deleted = false ${recordTypeFilter}
     ORDER BY created_at DESC`,
    [patientId]
  );

  const records = result.rows.map((row) => {
    try {
      const decrypted = decryptRecord({
        encryptedData: row.encrypted_data,
        wrappedKey: row.wrapped_key,
      });
      return {
        id: row.id,
        recordType: row.record_type,
        data: JSON.parse(decrypted.toString('utf8')),
        createdAt: row.created_at,
      };
    } catch (err) {
      logger.error(`Failed to decrypt record ${row.id}`, err);
      return { id: row.id, recordType: row.record_type, data: null };
    }
  });

  await logAccess(req, 'DOCTOR_VIEW_RECORDS', 'patient', patientId, {
    consentId: consent.id,
    accessLevel: consent.access_level,
    recordCount: records.length,
  });

  return res.status(200).json({ success: true, data: records });
}

// ─── Doctor: Create prescription record ──────────────────────────────────

async function createPrescription(req, res) {
  const doctorId = req.user.id;
  const { patientId, diagnosis, medications, notes } = req.validated.body;

  // Verify consent
  const consent = await checkDoctorConsent(doctorId, patientId);
  if (!consent) {
    return res.status(403).json({ success: false, error: 'No patient consent' });
  }

  const prescriptionData = {
    diagnosis,
    medications,
    notes,
    prescribedBy: req.user.id,
    prescribedAt: new Date().toISOString(),
  };

  const { encryptedData, wrappedKey } = encryptRecord(
    JSON.stringify(prescriptionData)
  );

  const result = await pool.query(
    `INSERT INTO medical_records 
     (patient_id, created_by_id, record_type, encrypted_data, wrapped_key)
     VALUES ($1, $2, 'prescription', $3, $4)
     RETURNING id, created_at`,
    [patientId, doctorId, encryptedData, wrappedKey]
  );

  await logAccess(req, 'PRESCRIPTION_CREATED', 'patient', patientId, {
    recordId: result.rows[0].id,
  });

  return res.status(201).json({
    success: true,
    data: { id: result.rows[0].id, createdAt: result.rows[0].created_at },
  });
}

// ─── Emergency Access ─────────────────────────────────────────────────────

async function emergencyAccess(req, res) {
  const doctorId = req.user.id;
  const { patientId } = req.params;
  const { reason } = req.body;

  if (!reason || reason.trim().length < 10) {
    return res.status(400).json({ success: false, error: 'Emergency reason required (min 10 chars)' });
  }

  const TTL = parseInt(process.env.EMERGENCY_ACCESS_TTL_MINUTES || '30', 10);

  // Log emergency access BEFORE granting (non-negotiable audit trail)
  await pool.query(
    `INSERT INTO emergency_access_log 
     (doctor_id, patient_id, reason, expires_at, ip_address)
     VALUES ($1, $2, $3, NOW() + ($4 || ' minutes')::INTERVAL, $5)`,
    [doctorId, patientId, reason.trim(), TTL, req.ip]
  );

  await logAccess(req, 'EMERGENCY_ACCESS', 'patient', patientId, { reason, ttlMinutes: TTL });

  // Only return critical/emergency-flagged records
  const result = await pool.query(
    `SELECT id, record_type, encrypted_data, wrapped_key, created_at
     FROM medical_records
     WHERE patient_id = $1 
       AND is_deleted = false 
       AND is_emergency_visible = true
     ORDER BY created_at DESC
     LIMIT 20`,
    [patientId]
  );

  const records = result.rows.map((row) => {
    try {
      const decrypted = decryptRecord({
        encryptedData: row.encrypted_data,
        wrappedKey: row.wrapped_key,
      });
      return {
        id: row.id,
        recordType: row.record_type,
        data: JSON.parse(decrypted.toString('utf8')),
        createdAt: row.created_at,
      };
    } catch {
      return { id: row.id, error: 'Decryption failed' };
    }
  });

  return res.status(200).json({
    success: true,
    warning: `EMERGENCY ACCESS - All access is logged. Expires in ${TTL} minutes.`,
    data: records,
  });
}

module.exports = {
  getOwnRecords,
  getDoctorViewRecords,
  createPrescription,
  emergencyAccess,
};
