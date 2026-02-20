const { generateQRCode } = require('../services/qr.service');
const { initiateConsentRequest } = require('./consent.controller');
const logger = require('../config/logger');

async function getPatientQR(req, res) {
  const patientId = req.user.id;
  try {
    const { qrDataUrl, expiresAt } = await generateQRCode(patientId);
    return res.status(200).json({
      success: true,
      data: { qrDataUrl, expiresAt, ttlSeconds: parseInt(process.env.QR_TOKEN_TTL_SECONDS || '300', 10) },
    });
  } catch (err) {
    logger.error('QR generation error', err);
    return res.status(500).json({ success: false, error: 'Failed to generate QR code' });
  }
}

// Doctor scans QR → calls initiateConsentRequest
const scanQR = initiateConsentRequest;

module.exports = { getPatientQR, scanQR };
