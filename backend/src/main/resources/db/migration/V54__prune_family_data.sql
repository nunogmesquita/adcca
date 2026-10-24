-- One-off prune of every family (parent/athlete) record and everything that hangs off them.
-- Production only ever held test families; the athlete/parent lifecycle rework (archive, restore,
-- change guardian, permanent delete) starts from empty family tables instead of migrating test data
-- that breaks its invariants (archived athletes with live enrollments, archived parents with active
-- athletes).
--
-- Kept: seasons, activities, teams, coaches and their equipment orders, games and events (scorer links
-- go NULL), trial attendance, equipment catalogue, settings, email templates and the invoice/payment
-- note number counters (numbering continues, never reused).
--
-- DELETE rather than TRUNCATE so each foreign key's own ON DELETE rule applies: CASCADE for athlete-owned
-- rows (teams, attendance, call-ups, physical data, siblings), SET NULL for game events. Any RESTRICT
-- reference missed here fails the migration instead of silently surviving.

-- Billing
DELETE FROM ifthenpay_transactions;
DELETE FROM invoice_line_items;
DELETE FROM parent_credits;
DELETE FROM invoices;
DELETE FROM fee_suspensions;

-- Purchases tied to a family (coach orders have neither column set and are kept)
DELETE FROM equipment_orders WHERE parent_id IS NOT NULL OR athlete_id IS NOT NULL;
DELETE FROM colonias_enrollments;
DELETE FROM ferias_desportivas_enrollments;

-- Enrollments and identity review
DELETE FROM enrollments;
DELETE FROM enrollment_submissions;
DELETE FROM duplicate_review;
DELETE FROM coach_child_claim;

-- People
DELETE FROM athletes;
DELETE FROM parents;

-- Parent email verification state
DELETE FROM otp_challenges;
DELETE FROM otp_failures;

-- Documents link by entity id without a foreign key. Their S3 objects (documents/ATHLETE/...,
-- documents/PARENT/...) are removed separately after the deploy.
DELETE FROM documents WHERE entity_type IN ('ATHLETE', 'PARENT');
