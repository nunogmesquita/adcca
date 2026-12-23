-- Tests a player does not do in a session (N/A). Kept apart from the results, so no average, comparison
-- or history can mistake one for a value.
CREATE TABLE assessment_exemptions (
    assessment_id uuid NOT NULL REFERENCES assessments (id) ON DELETE CASCADE,
    athlete_id    uuid NOT NULL REFERENCES athletes (id) ON DELETE CASCADE,
    metric_id     uuid NOT NULL REFERENCES metric_definitions (id),
    PRIMARY KEY (assessment_id, athlete_id, metric_id)
);

CREATE INDEX idx_assessment_exemptions_athlete ON assessment_exemptions (athlete_id);
