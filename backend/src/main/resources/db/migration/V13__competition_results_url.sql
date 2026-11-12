-- Where the official federation site publishes the team's results.
ALTER TABLE team_competitions ADD COLUMN results_url character varying(500);
