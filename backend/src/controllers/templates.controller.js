const pool = require('../config/db');
const logger = require('../config/logger');

async function createTemplate(req, res) {
  const doctorId = req.user.id;
  const { templateName, diagnosis, medications, notes } = req.body;

  if (!templateName || !medications?.length) {
    return res.status(400).json({ success: false, error: 'Template name and medications required' });
  }

  const result = await pool.query(
    `INSERT INTO prescription_templates 
     (doctor_id, template_name, diagnosis, medications, notes)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, template_name, created_at`,
    [doctorId, templateName, diagnosis || null, JSON.stringify(medications), notes || null]
  );

  return res.status(201).json({ success: true, data: result.rows[0] });
}

async function getTemplates(req, res) {
  const doctorId = req.user.id;

  const result = await pool.query(
    `SELECT id, template_name, diagnosis, medications, notes, created_at
     FROM prescription_templates
     WHERE doctor_id = $1 AND is_active = true
     ORDER BY template_name ASC`,
    [doctorId]
  );

  return res.status(200).json({ success: true, data: result.rows });
}

async function deleteTemplate(req, res) {
  const doctorId = req.user.id;
  const { id } = req.params;

  const result = await pool.query(
    `UPDATE prescription_templates SET is_active = false 
     WHERE id = $1 AND doctor_id = $2 RETURNING id`,
    [id, doctorId]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ success: false, error: 'Template not found' });
  }

  return res.status(200).json({ success: true, message: 'Template deleted' });
}

module.exports = { createTemplate, getTemplates, deleteTemplate };
