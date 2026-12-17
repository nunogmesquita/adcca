-- The planned RPE and minutes left the session plan and the week sheet; their data goes too.
ALTER TABLE ut_plans
    DROP COLUMN planned_rpe,
    DROP COLUMN planned_minutes;
