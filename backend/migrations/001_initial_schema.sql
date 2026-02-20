-- ============================================================
-- Healthcare MVP Database Schema
-- PostgreSQL 16+
-- Run in order. Use a migration tool (e.g. node-pg-migrate) in production.
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Users (both patients and doctors) ───────────────────────────────────
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(254) UNIQUE NOT NULL,
    password_hash   TEXT NOT NULL,
    full_name       VARCHAR(200) NOT NULL,
    phone_number    VARCHAR(20),
    date_of_birth   DATE,
    role            VARCHAR(20) NOT NULL CHECK (role IN ('patient', 'doctor', 'admin')),
    is_active       BOOLEAN NOT NULL DEFAULT true,
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- ─── Patient Profiles ─────────────────────────────────────────────────────
CREATE TABLE patient_profiles (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blood_type      VARCHAR(5),
    allergies       TEXT[],
    emergency_contact_name  VARCHAR(200),
    emergency_contact_phone VARCHAR(20),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ─── Doctor Profiles ──────────────────────────────────────────────────────
CREATE TABLE doctor_profiles (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    license_number  VARCHAR(100) UNIQUE NOT NULL,
    specialty       VARCHAR(100),
    hospital_name   VARCHAR(200),
    is_verified     BOOLEAN NOT NULL DEFAULT false,  -- hospital admin verifies
    verified_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

CREATE INDEX idx_doctor_verified ON doctor_profiles(is_verified);

-- ─── QR Sessions ──────────────────────────────────────────────────────────
-- Maps opaque session tokens to patients (QR never contains patient ID)
CREATE TABLE qr_sessions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_token   VARCHAR(100) UNIQUE NOT NULL,
    patient_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at      TIMESTAMPTZ NOT NULL,
    is_used         BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_qr_sessions_token ON qr_sessions(session_token);
CREATE INDEX idx_qr_sessions_expires ON qr_sessions(expires_at);

-- ─── Consent Requests ─────────────────────────────────────────────────────
CREATE TABLE consent_requests (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id      UUID NOT NULL REFERENCES users(id),
    doctor_id       UUID NOT NULL REFERENCES users(id),
    request_type    VARCHAR(50) NOT NULL DEFAULT 'view_records',
    status          VARCHAR(20) NOT NULL DEFAULT 'pending' 
                        CHECK (status IN ('pending', 'approved', 'rejected', 'expired')),
    qr_session_token VARCHAR(100),
    responded_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_consent_req_patient ON consent_requests(patient_id, status);
CREATE INDEX idx_consent_req_doctor ON consent_requests(doctor_id);

-- ─── Consent Grants ───────────────────────────────────────────────────────
-- Active access grants from patient to doctor
CREATE TABLE consent_grants (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id          UUID NOT NULL REFERENCES users(id),
    doctor_id           UUID NOT NULL REFERENCES users(id),
    consent_request_id  UUID REFERENCES consent_requests(id),
    access_level        VARCHAR(50) NOT NULL DEFAULT 'full'
                            CHECK (access_level IN ('full', 'appointments_only', 'prescriptions_only')),
    is_active           BOOLEAN NOT NULL DEFAULT true,
    expires_at          TIMESTAMPTZ NOT NULL,
    revoked_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(patient_id, doctor_id)
);

CREATE INDEX idx_consent_grants_active ON consent_grants(patient_id, doctor_id, is_active, expires_at);

-- ─── Medical Records ──────────────────────────────────────────────────────
-- All sensitive data encrypted before storage
CREATE TABLE medical_records (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id          UUID NOT NULL REFERENCES users(id),
    created_by_id       UUID NOT NULL REFERENCES users(id),
    record_type         VARCHAR(50) NOT NULL 
                            CHECK (record_type IN ('prescription', 'diagnosis', 'lab_result', 
                                                   'appointment_note', 'vital_signs', 'allergy')),
    encrypted_data      JSONB NOT NULL,   -- { ciphertext, iv, authTag }
    wrapped_key         TEXT NOT NULL,    -- RSA-wrapped AES key (base64)
    is_emergency_visible BOOLEAN NOT NULL DEFAULT false,  -- visible in emergency mode
    is_deleted          BOOLEAN NOT NULL DEFAULT false,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_records_patient ON medical_records(patient_id, is_deleted);
CREATE INDEX idx_records_emergency ON medical_records(patient_id, is_emergency_visible) WHERE is_deleted = false;

-- ─── OTP Requests ─────────────────────────────────────────────────────────
CREATE TABLE otp_requests (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email       VARCHAR(254) NOT NULL,
    otp_hash    VARCHAR(64) NOT NULL,   -- SHA-256 of OTP, NOT plaintext
    expires_at  TIMESTAMPTZ NOT NULL,
    attempts    INTEGER NOT NULL DEFAULT 0,
    is_used     BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_otp_email ON otp_requests(email, is_used);

-- ─── Appointments ─────────────────────────────────────────────────────────
CREATE TABLE appointments (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id          UUID NOT NULL REFERENCES users(id),
    doctor_id           UUID NOT NULL REFERENCES users(id),
    scheduled_at        TIMESTAMPTZ NOT NULL,
    duration_minutes    INTEGER NOT NULL DEFAULT 30,
    appointment_type    VARCHAR(50) NOT NULL 
                            CHECK (appointment_type IN ('consultation', 'follow_up', 'emergency', 'telemedicine')),
    status              VARCHAR(20) NOT NULL DEFAULT 'scheduled'
                            CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_appointments_doctor ON appointments(doctor_id, scheduled_at);
CREATE INDEX idx_appointments_patient ON appointments(patient_id, scheduled_at);

-- ─── Prescription Templates ───────────────────────────────────────────────
CREATE TABLE prescription_templates (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id       UUID NOT NULL REFERENCES users(id),
    template_name   VARCHAR(200) NOT NULL,
    diagnosis       TEXT,
    medications     JSONB NOT NULL,   -- array of {name, dosage, frequency, duration}
    notes           TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_templates_doctor ON prescription_templates(doctor_id, is_active);

-- ─── Access Logs ──────────────────────────────────────────────────────────
CREATE TABLE access_logs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID REFERENCES users(id),
    user_role       VARCHAR(20),
    action_type     VARCHAR(100) NOT NULL,
    resource_type   VARCHAR(100),
    resource_id     TEXT,
    ip_address      INET,
    user_agent      TEXT,
    metadata        JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_access_logs_user ON access_logs(user_id, created_at DESC);
CREATE INDEX idx_access_logs_resource ON access_logs(resource_type, resource_id);

-- ─── Emergency Access Log ─────────────────────────────────────────────────
CREATE TABLE emergency_access_log (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id   UUID NOT NULL REFERENCES users(id),
    patient_id  UUID NOT NULL REFERENCES users(id),
    reason      TEXT NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    ip_address  INET,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_emergency_log_patient ON emergency_access_log(patient_id, created_at DESC);

-- ─── Update trigger ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_consent_grants_updated BEFORE UPDATE ON consent_grants FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_appointments_updated BEFORE UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_records_updated BEFORE UPDATE ON medical_records FOR EACH ROW EXECUTE FUNCTION update_updated_at();
