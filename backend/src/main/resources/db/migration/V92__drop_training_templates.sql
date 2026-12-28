-- A training plan no longer starts from a template or another training: every plan is a session's.
DELETE FROM ut_plans WHERE template_name IS NOT NULL;
ALTER TABLE ut_plans
    DROP COLUMN template_name,
    DROP COLUMN template_sport;
ALTER TABLE ut_plans ALTER COLUMN event_id SET NOT NULL;
