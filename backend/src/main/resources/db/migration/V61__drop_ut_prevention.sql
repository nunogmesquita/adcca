-- The injury-prevention log left the session plan; its data goes too.
ALTER TABLE ut_plans
    DROP COLUMN prevention;
