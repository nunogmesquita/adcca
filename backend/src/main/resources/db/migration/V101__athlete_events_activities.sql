-- The athlete's history also says who added, changed or removed an activity, and when.
ALTER TABLE athlete_events DROP CONSTRAINT chk_athlete_events_type;
ALTER TABLE athlete_events
    ADD CONSTRAINT chk_athlete_events_type CHECK (type IN (
        'ARCHIVED', 'RESTORED', 'PARENT_CHANGED', 'ANONYMIZED', 'HARD_DELETED',
        'ACTIVITY_ADDED', 'ACTIVITY_CHANGED', 'ACTIVITY_REMOVED'
    ));
