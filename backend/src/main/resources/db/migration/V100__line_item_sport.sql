-- Each line keeps the sport it charged for: the club may move an enrolment to another sport later, and
-- the revenue by sport must not move with it.
ALTER TABLE invoice_line_items ADD COLUMN sport character varying(50);

UPDATE invoice_line_items li
SET sport = a.sport
FROM enrollments e
JOIN activities a ON a.id = e.activity_id
WHERE li.enrollment_id = e.id;
