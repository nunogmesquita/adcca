-- Every season ends on 31 July (CcExpiryService.SEASON_END), so the admin setting added in V23 is gone.
ALTER TABLE association_settings
    DROP COLUMN season_end_month,
    DROP COLUMN season_end_day;
