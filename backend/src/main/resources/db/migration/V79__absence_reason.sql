-- Why an athlete missed a training, picked from a short list (other sports round, 2026-12-23). With
-- OTHER, the note says why. Parents only see whether the absence was justified.
ALTER TABLE session_attendance
    ADD COLUMN absence_reason varchar(20);
