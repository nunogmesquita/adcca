-- The Google Calendar integration has been removed. It never ran in production
-- (app.google-calendar.enabled was always false), so these hold no live data.
DROP TABLE google_calendar_editors;

ALTER TABLE seasons DROP COLUMN google_calendar_id;
ALTER TABLE teams DROP COLUMN google_calendar_id;
ALTER TABLE association_settings DROP COLUMN revoke_calendar_on_cancel;
