const pool = require('../config/db');
const { checkDoctorConsent } = require('./consent.controller');
const { logAccess } = require('../middleware/accessLog.middleware');
const logger = require('../config/logger');

async function createAppointment(req, res) {
  const doctorId = req.user.id;
  const { patientId, scheduledAt, durationMinutes, type, notes } = req.validated.body;

  const consent = await checkDoctorConsent(doctorId, patientId);
  if (!consent) {
    return res.status(403).json({ success: false, error: 'No patient consent' });
  }

  const result = await pool.query(
    `INSERT INTO appointments 
     (patient_id, doctor_id, scheduled_at, duration_minutes, appointment_type, notes, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'scheduled')
     RETURNING id, scheduled_at, status`,
    [patientId, doctorId, scheduledAt, durationMinutes || 30, type, notes || null]
  );

  await logAccess(req, 'APPOINTMENT_CREATED', 'patient', patientId);

  return res.status(201).json({ success: true, data: result.rows[0] });
}

async function getDoctorAppointments(req, res) {
  const doctorId = req.user.id;
  const { from, to } = req.query;

  const result = await pool.query(
    `SELECT a.id, a.scheduled_at, a.duration_minutes, a.appointment_type, a.status,
            u.full_name AS patient_name, u.id AS patient_id
     FROM appointments a
     JOIN users u ON u.id = a.patient_id
     WHERE a.doctor_id = $1
       AND ($2::timestamptz IS NULL OR a.scheduled_at >= $2::timestamptz)
       AND ($3::timestamptz IS NULL OR a.scheduled_at <= $3::timestamptz)
     ORDER BY a.scheduled_at ASC`,
    [doctorId, from || null, to || null]
  );

  return res.status(200).json({ success: true, data: result.rows });
}

async function getPatientAppointments(req, res) {
  const patientId = req.user.id;

  const result = await pool.query(
    `SELECT a.id, a.scheduled_at, a.duration_minutes, a.appointment_type, a.status,
            u.full_name AS doctor_name, dp.specialty
     FROM appointments a
     JOIN users u ON u.id = a.doctor_id
     LEFT JOIN doctor_profiles dp ON dp.user_id = a.doctor_id
     WHERE a.patient_id = $1
     ORDER BY a.scheduled_at DESC
     LIMIT 50`,
    [patientId]
  );

  return res.status(200).json({ success: true, data: result.rows });
}

async function updateAppointmentStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;
  const userId = req.user.id;

  if (!['cancelled', 'completed', 'no_show'].includes(status)) {
    return res.status(400).json({ success: false, error: 'Invalid status' });
  }

  const result = await pool.query(
    `UPDATE appointments SET status = $1
     WHERE id = $2 AND (doctor_id = $3 OR patient_id = $3)
     RETURNING id, status`,
    [status, id, userId]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ success: false, error: 'Appointment not found' });
  }

  return res.status(200).json({ success: true, data: result.rows[0] });
}

module.exports = {
  createAppointment,
  getDoctorAppointments,
  getPatientAppointments,
  updateAppointmentStatus,
};
