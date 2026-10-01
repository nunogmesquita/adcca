-- =============================================
-- PARENT EMAIL OTP CHALLENGES
-- Short-lived, hashed one-time codes used to verify a parent controls an email
-- before allowing self-service renewal / add / remove / cancel on their athletes.
-- The code is stored only as a BCrypt hash; rows are purged after expiry by a scheduled job.
-- =============================================
CREATE TABLE otp_challenges (
    id          UUID PRIMARY KEY,
    email       VARCHAR(255) NOT NULL,
    code_hash   VARCHAR(100) NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    attempts    INT NOT NULL DEFAULT 0,
    consumed    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL
);

-- One active challenge per (normalized) email is enforced in the service by replacing prior rows;
-- these indexes support lookup by email and cleanup by expiry.
CREATE INDEX idx_otp_challenges_email ON otp_challenges (email);
CREATE INDEX idx_otp_challenges_expires_at ON otp_challenges (expires_at);

-- Email template for the verification code. {{code}} and {{ttl_minutes}} are substituted at send time.
INSERT INTO email_templates (id, template_key, subject, body_html, created_at)
VALUES (
    '00000000-0000-0000-0000-00000000000a',
    'OTP_VERIFICATION',
    'ADCCA - Código de verificação',
    '<h2>Código de verificação</h2><p>Utilize o seguinte código para confirmar as alterações à inscrição:</p><p style="font-size:24px;font-weight:bold;letter-spacing:3px">{{code}}</p><p>O código é válido durante {{ttl_minutes}} minutos. Se não pediu este código, ignore este email.</p><p>ADCCA</p>',
    NOW()
);
