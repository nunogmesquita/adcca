-- Permanent delete keeps a row only when other records (enrollments, invoices, ...) need it, and then
-- strips its personal data. anonymized_at marks that terminal state: such a row is never restored,
-- matched as a duplicate or offered anywhere.
ALTER TABLE athletes ADD COLUMN anonymized_at TIMESTAMPTZ;
ALTER TABLE parents ADD COLUMN anonymized_at TIMESTAMPTZ;
