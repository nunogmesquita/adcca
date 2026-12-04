-- Optimistic locking for the camp records admins edit by hand: two admins saving the same booking,
-- place, offer or refund at once get a conflict instead of the last write silently winning.
ALTER TABLE ferias_desportivas_enrollments ADD COLUMN version bigint DEFAULT 0 NOT NULL;
ALTER TABLE colonias_enrollments ADD COLUMN version bigint DEFAULT 0 NOT NULL;
ALTER TABLE ferias_offers ADD COLUMN version bigint DEFAULT 0 NOT NULL;
ALTER TABLE camp_refunds ADD COLUMN version bigint DEFAULT 0 NOT NULL;
