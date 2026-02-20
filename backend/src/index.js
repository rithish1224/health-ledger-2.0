require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const cron = require('node-cron');

const logger = require('./config/logger');
const { requestLogger } = require('./middleware/accessLog.middleware');
const routes = require('./routes');
const { cleanupExpiredSessions } = require('./services/qr.service');

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Security Middleware ───────────────────────────────────────────────────

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
}));

// CORS - whitelist only known origins
const allowedOrigins = [
  process.env.PATIENT_APP_ORIGIN,
  process.env.DOCTOR_APP_ORIGIN,
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman in dev)
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV === 'development') {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin ${origin} not allowed`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Global rate limit (secondary defense; endpoints have their own)
app.use(rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 900000,
  max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,
  standardHeaders: true,
  legacyHeaders: false,
}));

// Body parsing with size limits
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Request logging
app.use(requestLogger);

// ─── Trust Proxy (for rate-limit IP accuracy behind nginx/load balancer) ──
app.set('trust proxy', 1);

// ─── API Routes ───────────────────────────────────────────────────────────
app.use('/api/v1', routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ success: false, error: 'Internal server error' });
});

// ─── Cron Jobs ────────────────────────────────────────────────────────────
// Cleanup expired QR sessions every 5 minutes
cron.schedule('*/5 * * * *', () => {
  cleanupExpiredSessions().catch(err => logger.error('Cron QR cleanup failed', err));
});

// ─── Start Server ─────────────────────────────────────────────────────────
app.listen(PORT, () => {
  logger.info(`Healthcare MVP API running on port ${PORT} [${process.env.NODE_ENV}]`);
});

module.exports = app;
