const { z } = require('zod');

/**
 * Validate request using Zod schema
 * Usage: validate(schema) as middleware
 */
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: result.error.flatten().fieldErrors,
      });
    }

    req.validated = result.data;
    next();
  };
}

// ─── Schemas ───────────────────────────────────────────────────────────────

const schemas = {
  register: z.object({
    body: z.object({
      email: z.string().email().max(254),
      password: z.string().min(8).max(128).regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,
        'Password must contain uppercase, lowercase, number, and special character'
      ),
      fullName: z.string().min(2).max(200),
      phoneNumber: z.string().regex(/^\+?[1-9]\d{7,14}$/).optional(),
      dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }),
  }),

  login: z.object({
    body: z.object({
      email: z.string().email(),
      password: z.string().min(1),
    }),
  }),

  forgotPassword: z.object({
    body: z.object({
      email: z.string().email(),
    }),
  }),

  resetPassword: z.object({
    body: z.object({
      email: z.string().email(),
      otp: z.string().length(6).regex(/^\d+$/),
      newPassword: z.string().min(8).max(128).regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,
        'Password must meet complexity requirements'
      ),
    }),
  }),

  consentDecision: z.object({
    body: z.object({
      consentRequestId: z.string().uuid(),
      decision: z.enum(['approved', 'rejected']),
      accessLevel: z.enum(['full', 'appointments_only', 'prescriptions_only']).optional(),
      expiresInHours: z.number().int().min(1).max(72).optional().default(24),
    }),
  }),

  createAppointment: z.object({
    body: z.object({
      patientId: z.string().uuid(),
      scheduledAt: z.string().datetime(),
      durationMinutes: z.number().int().min(15).max(120).default(30),
      type: z.enum(['consultation', 'follow_up', 'emergency', 'telemedicine']),
      notes: z.string().max(1000).optional(),
    }),
  }),

  createPrescription: z.object({
    body: z.object({
      patientId: z.string().uuid(),
      diagnosis: z.string().max(500),
      medications: z.array(z.object({
        name: z.string().max(200),
        dosage: z.string().max(100),
        frequency: z.string().max(100),
        duration: z.string().max(100),
        instructions: z.string().max(500).optional(),
      })).min(1).max(10),
      notes: z.string().max(1000).optional(),
    }),
  }),

  qrScan: z.object({
    body: z.object({
      token: z.string().min(10),
      requestType: z.enum(['view_records', 'emergency']).default('view_records'),
    }),
  }),
};

module.exports = { validate, schemas };
