-- Optional Google Calendar parents can subscribe to, next to the WhatsApp group link.
ALTER TABLE activities ADD COLUMN google_calendar_link varchar(500);
