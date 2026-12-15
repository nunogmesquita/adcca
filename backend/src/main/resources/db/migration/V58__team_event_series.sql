-- Events repeated every week share a series id, so they can be changed or removed together.
ALTER TABLE team_events
    ADD COLUMN series_id UUID;

CREATE INDEX idx_team_events_series ON team_events (series_id) WHERE series_id IS NOT NULL;
