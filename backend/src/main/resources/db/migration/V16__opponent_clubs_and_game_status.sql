-- The clubs ADCCA plays against, shared by every sport. Admins and coaches keep the list; a game
-- points at one, and game_details.opponent keeps a copy of its name for the screens that only
-- show text (renames and merges rewrite it).
CREATE TABLE opponent_clubs (
    id uuid PRIMARY KEY,
    name varchar(120) NOT NULL,
    -- Lower case, no accents, single spaces: "G.D. Fontelo" and "gd fontelo" still differ, but
    -- "Lamaçães" and "lamacaes" are the same club.
    name_key varchar(120) NOT NULL UNIQUE,
    crest_document_id uuid,
    pavilion_name varchar(160),
    pavilion_maps_url varchar(500),
    updated_by_name varchar(120),
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

ALTER TABLE game_details
    ADD COLUMN opponent_club_id uuid REFERENCES opponent_clubs (id),
    ADD COLUMN status varchar(10) NOT NULL DEFAULT 'SCHEDULED',
    ADD COLUMN venue_maps_url varchar(500),
    ADD CONSTRAINT game_details_status_check CHECK (status IN ('SCHEDULED', 'POSTPONED', 'CANCELLED'));

CREATE INDEX game_details_opponent_club_idx ON game_details (opponent_club_id);

-- Games whose kick-off time is not known yet; they sit at noon Lisbon time and never show a time.
ALTER TABLE team_events
    ADD COLUMN time_tbd boolean NOT NULL DEFAULT false,
    -- Set when an admin, who has no coach record, saved the event last.
    ADD COLUMN updated_by_admin boolean NOT NULL DEFAULT false;

CREATE INDEX team_events_type_starts_idx ON team_events (type, starts_at);

-- One club per distinct opponent already typed, so no game is left without one.
INSERT INTO opponent_clubs (id, name, name_key, created_at, updated_at)
SELECT gen_random_uuid(), min(trim(opponent)), athlete_normalize_name(opponent), now(), now()
FROM game_details
WHERE athlete_normalize_name(opponent) IS NOT NULL
GROUP BY athlete_normalize_name(opponent);

UPDATE game_details g
SET opponent_club_id = c.id
FROM opponent_clubs c
WHERE c.name_key = athlete_normalize_name(g.opponent);
