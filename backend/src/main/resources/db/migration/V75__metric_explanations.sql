-- How to run a coach's own test, shown beside its name. The built-in tests are explained in the app.
ALTER TABLE metric_definitions
    ADD COLUMN purpose text,
    ADD COLUMN steps text,
    ADD COLUMN material text,
    ADD COLUMN expected text;
