const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { issueTokens, verifyRefreshToken } = require('../middleware/auth.middleware');
const { createAndSendOTP, verifyOTP } = require('../services/otp.service');
const logger = require('../config/logger');

// ─── Patient Register ──────────────────────────────────────────────────────

async function register(req, res) {
  const { email, password, fullName, phoneNumber, dateOfBirth } = req.validated.body;

  try {
    // Check duplicate
    const existing = await pool.query(
      `SELECT id FROM users WHERE email = $1`, [email]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, phone_number, date_of_birth, role)
       VALUES ($1, $2, $3, $4, $5, 'patient')
       RETURNING id, email, full_name, role, created_at`,
      [email, passwordHash, fullName, phoneNumber || null, dateOfBirth || null]
    );

    const user = result.rows[0];

    // Create patient profile
    await pool.query(
      `INSERT INTO patient_profiles (user_id) VALUES ($1)`,
      [user.id]
    );

    const { accessToken, refreshToken } = issueTokens(user.id, user.role);

    logger.info(`New patient registered: ${user.id}`);

    return res.status(201).json({
      success: true,
      data: {
        user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role },
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    logger.error('Register error', err);
    return res.status(500).json({ success: false, error: 'Registration failed' });
  }
}

// ─── Login ─────────────────────────────────────────────────────────────────

async function login(req, res) {
  const { email, password } = req.validated.body;

  try {
    const result = await pool.query(
      `SELECT id, email, password_hash, role, is_active, full_name 
       FROM users WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      // Constant time - prevent timing attacks revealing valid emails
      await bcrypt.compare(password, '$2a$12$invalidhashpaddingtomatchtime0000000000000000000000000000');
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(401).json({ success: false, error: 'Account suspended' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    // Update last login
    await pool.query(
      `UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]
    );

    const { accessToken, refreshToken } = issueTokens(user.id, user.role);

    return res.status(200).json({
      success: true,
      data: {
        user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role },
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    logger.error('Login error', err);
    return res.status(500).json({ success: false, error: 'Login failed' });
  }
}

// ─── Refresh Token ─────────────────────────────────────────────────────────

async function refresh(req, res) {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ success: false, error: 'Refresh token required' });
  }

  try {
    const payload = verifyRefreshToken(refreshToken);
    
    const userResult = await pool.query(
      `SELECT id, role, is_active FROM users WHERE id = $1`, [payload.sub]
    );

    if (!userResult.rows[0]?.is_active) {
      return res.status(401).json({ success: false, error: 'Account inactive' });
    }

    const { accessToken, refreshToken: newRefreshToken } = issueTokens(payload.sub, payload.role);

    return res.status(200).json({
      success: true,
      data: { accessToken, refreshToken: newRefreshToken },
    });
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Invalid refresh token' });
  }
}

// ─── Forgot Password ───────────────────────────────────────────────────────

async function forgotPassword(req, res) {
  const { email } = req.validated.body;

  try {
    await createAndSendOTP(email);
    // Always return success to prevent email enumeration
    return res.status(200).json({
      success: true,
      message: 'If that email exists, an OTP has been sent',
    });
  } catch (err) {
    logger.error('Forgot password error', err);
    return res.status(500).json({ success: false, error: 'Failed to send OTP' });
  }
}

// ─── Reset Password ────────────────────────────────────────────────────────

async function resetPassword(req, res) {
  const { email, otp, newPassword } = req.validated.body;

  try {
    await verifyOTP(email, otp);

    const passwordHash = await bcrypt.hash(newPassword, 12);

    const result = await pool.query(
      `UPDATE users SET password_hash = $1 WHERE email = $2 RETURNING id`,
      [passwordHash, email]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    logger.info(`Password reset for user with email: ${email}`);

    return res.status(200).json({ success: true, message: 'Password reset successfully' });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
}

module.exports = { register, login, refresh, forgotPassword, resetPassword };
