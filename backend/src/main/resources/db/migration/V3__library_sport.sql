-- The exercise library and the training templates are kept per sport; everything so far is futsal's.
-- Like activities.sport, the sport is the sports table's name, checked by the service.
ALTER TABLE exercises ADD COLUMN sport varchar(50) NOT NULL DEFAULT 'Futsal';
CREATE INDEX idx_exercises_sport ON exercises (sport);

ALTER TABLE ut_plans ADD COLUMN template_sport varchar(50);
UPDATE ut_plans SET template_sport = 'Futsal' WHERE template_name IS NOT NULL;
ALTER TABLE ut_plans ADD CONSTRAINT ut_plans_template_sport_check
    CHECK ((template_name IS NULL) = (template_sport IS NULL));
