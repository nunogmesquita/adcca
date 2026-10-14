-- Day and month on which every season ends (default 31 July). Seasons have no end date of their
-- own; the CC-expiry alert uses this to warn about CCs that expire before the season is over.
-- NOT NULL with defaults so the existing singleton association_settings row (id = 1) gets values.
ALTER TABLE association_settings
    ADD COLUMN season_end_month INT NOT NULL DEFAULT 7,
    ADD COLUMN season_end_day INT NOT NULL DEFAULT 31;
