const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validate, schemas } = require('../middleware/validation.middleware');

// Controllers
const authCtrl = require('../controllers/auth.controller');
const qrCtrl = require('../controllers/qr.controller');
const consentCtrl = require('../controllers/consent.controller');
const recordsCtrl = require('../controllers/records.controller');
const appointmentsCtrl = require('../controllers/appointments.controller');
const templatesCtrl = require('../controllers/templates.controller');

const router = express.Router();

// ─── Rate Limiters ─────────────────────────────────────────────────────────

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  message: { success: false, error: 'Too many auth attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  message: { success: false, error: 'Too many OTP requests' },
});

const qrLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 min
  max: 10,
  message: { success: false, error: 'Too many QR requests' },
});

// ─── Auth Routes (/api/v1/auth) ────────────────────────────────────────────
// POST /api/v1/auth/register        — Patient register
// POST /api/v1/auth/login           — Login (all roles)
// POST /api/v1/auth/refresh         — Refresh access token
// POST /api/v1/auth/forgot-password — Request OTP
// POST /api/v1/auth/reset-password  — Reset with OTP

router.post('/auth/register', authLimiter, validate(schemas.register), authCtrl.register);
router.post('/auth/login', authLimiter, validate(schemas.login), authCtrl.login);
router.post('/auth/refresh', authCtrl.refresh);
router.post('/auth/forgot-password', otpLimiter, validate(schemas.forgotPassword), authCtrl.forgotPassword);
router.post('/auth/reset-password', otpLimiter, validate(schemas.resetPassword), authCtrl.resetPassword);

// ─── QR Routes (/api/v1/qr) ───────────────────────────────────────────────
// GET  /api/v1/qr/generate          — Patient generates QR
// POST /api/v1/qr/scan              — Doctor scans QR (triggers consent request)

router.get('/qr/generate', qrLimiter, authenticate, authorize('patient'), qrCtrl.getPatientQR);
router.post('/qr/scan', authenticate, authorize('doctor'), validate(schemas.qrScan), qrCtrl.scanQR);

// ─── Consent Routes (/api/v1/consent) ─────────────────────────────────────
// GET  /api/v1/consent/pending          — Patient: get pending requests
// POST /api/v1/consent/respond          — Patient: approve/reject
// GET  /api/v1/consent/grants           — Patient: view active grants
// DELETE /api/v1/consent/revoke/:doctorId — Patient: revoke access

router.get('/consent/pending', authenticate, authorize('patient'), consentCtrl.getPendingRequests);
router.post('/consent/respond', authenticate, authorize('patient'), validate(schemas.consentDecision), consentCtrl.respondToConsent);
router.get('/consent/grants', authenticate, authorize('patient'), consentCtrl.getActiveGrants);
router.delete('/consent/revoke/:doctorId', authenticate, authorize('patient'), consentCtrl.revokeAccess);

// ─── Records Routes (/api/v1/records) ─────────────────────────────────────
// GET  /api/v1/records/me                      — Patient: view own records
// GET  /api/v1/records/patient/:patientId      — Doctor: view patient records (requires consent)
// POST /api/v1/records/prescription            — Doctor: create prescription
// GET  /api/v1/records/patient/:patientId/emergency — Doctor: emergency access

router.get('/records/me', authenticate, authorize('patient'), recordsCtrl.getOwnRecords);
router.get('/records/patient/:patientId', authenticate, authorize('doctor'), recordsCtrl.getDoctorViewRecords);
router.post('/records/prescription', authenticate, authorize('doctor'), validate(schemas.createPrescription), recordsCtrl.createPrescription);
router.get('/records/patient/:patientId/emergency', authenticate, authorize('doctor'), recordsCtrl.emergencyAccess);

// ─── Appointment Routes (/api/v1/appointments) ────────────────────────────
// POST /api/v1/appointments             — Doctor: create appointment
// GET  /api/v1/appointments/doctor      — Doctor: get own appointments (calendar)
// GET  /api/v1/appointments/patient     — Patient: get own appointments
// PATCH /api/v1/appointments/:id/status — Update status

router.post('/appointments', authenticate, authorize('doctor'), validate(schemas.createAppointment), appointmentsCtrl.createAppointment);
router.get('/appointments/doctor', authenticate, authorize('doctor'), appointmentsCtrl.getDoctorAppointments);
router.get('/appointments/patient', authenticate, authorize('patient'), appointmentsCtrl.getPatientAppointments);
router.patch('/appointments/:id/status', authenticate, appointmentsCtrl.updateAppointmentStatus);

// ─── Prescription Template Routes (/api/v1/templates) ─────────────────────
// POST   /api/v1/templates    — Doctor: create template
// GET    /api/v1/templates    — Doctor: list templates
// DELETE /api/v1/templates/:id — Doctor: delete template

router.post('/templates', authenticate, authorize('doctor'), templatesCtrl.createTemplate);
router.get('/templates', authenticate, authorize('doctor'), templatesCtrl.getTemplates);
router.delete('/templates/:id', authenticate, authorize('doctor'), templatesCtrl.deleteTemplate);

// ─── Access Logs (/api/v1/logs) ────────────────────────────────────────────
// GET /api/v1/logs/doctor     — Doctor: view own access logs

router.get('/logs/doctor', authenticate, authorize('doctor'), async (req, res) => {
  const pool = require('../config/db');
  const result = await pool.query(
    `SELECT action_type, resource_type, resource_id, ip_address, created_at, metadata
     FROM access_logs WHERE user_id = $1
     ORDER BY created_at DESC LIMIT 100`,
    [req.user.id]
  );
  return res.status(200).json({ success: true, data: result.rows });
});

// Health check
router.get('/health', (req, res) =>
  res.status(200).json({ success: true, status: 'ok', ts: new Date().toISOString() })
);

module.exports = router;
