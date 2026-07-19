-- Explicit sibling links between athletes (bidirectional, managed manually)
CREATE TABLE athlete_siblings (
    athlete_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    sibling_id UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
    PRIMARY KEY (athlete_id, sibling_id),
    CHECK (athlete_id <> sibling_id)
);

CREATE INDEX idx_athlete_siblings_athlete_id ON athlete_siblings(athlete_id);
CREATE INDEX idx_athlete_siblings_sibling_id ON athlete_siblings(sibling_id);
