-- The exercises each coach starred: personal, and gone with the coach or the exercise.
CREATE TABLE exercise_favourites (
    id uuid PRIMARY KEY,
    coach_id uuid NOT NULL REFERENCES coaches (id) ON DELETE CASCADE,
    exercise_id uuid NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT exercise_favourites_coach_exercise_key UNIQUE (coach_id, exercise_id)
);
CREATE INDEX exercise_favourites_exercise_idx ON exercise_favourites (exercise_id);
