-- Once-per-season charges (insurance, enrolment fee) remember whose and which season they are, so
-- they still count after the enrolment they were billed through is deleted (its link is set null).
ALTER TABLE invoice_line_items ADD COLUMN athlete_id uuid;
ALTER TABLE invoice_line_items ADD COLUMN season character varying(20);
ALTER TABLE invoice_line_items
    ADD CONSTRAINT invoice_line_items_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES athletes(id) ON DELETE SET NULL;

UPDATE invoice_line_items li
SET athlete_id = e.athlete_id, season = a.season
FROM enrollments e
JOIN activities a ON a.id = e.activity_id
WHERE li.enrollment_id = e.id AND li.type IN ('INSURANCE', 'ENROLLMENT_FEE');

CREATE INDEX idx_invoice_line_items_season_charge ON invoice_line_items (athlete_id, season, type)
    WHERE athlete_id IS NOT NULL;
