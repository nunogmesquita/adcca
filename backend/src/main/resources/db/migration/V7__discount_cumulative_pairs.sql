ALTER TABLE association_settings
    DROP COLUMN discounts_cumulative,
    ADD COLUMN sibling_multi_activity_cumulative  BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN sibling_coach_child_cumulative      BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN multi_activity_coach_child_cumulative BOOLEAN NOT NULL DEFAULT FALSE;
