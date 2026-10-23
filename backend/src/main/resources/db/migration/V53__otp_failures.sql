-- Wrong verification codes per email, kept apart from otp_challenges so that requesting a new code
-- (which replaces the challenge) no longer resets the count. Too many failures in a window lock the
-- email for both requesting and confirming codes. Any email can be locked, known or not, so a lock
-- reveals nothing about which emails are registered. Stale rows are purged by the OTP cleanup job.
CREATE TABLE otp_failures (
    email         VARCHAR(255) PRIMARY KEY,
    failures      INT NOT NULL DEFAULT 0,
    window_start  TIMESTAMPTZ NOT NULL,
    locked_until  TIMESTAMPTZ
);
