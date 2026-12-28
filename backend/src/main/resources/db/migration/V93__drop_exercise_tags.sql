-- An exercise no longer says its princípios, fundamentos and ações, nor what the coach points out:
-- the fields go with what was saved in them, in the library, its versions and the training plans.
ALTER TABLE exercises DROP COLUMN feedback;
UPDATE exercises SET details = details - 'principles' - 'fundamentos' - 'actions';
UPDATE exercise_versions
SET content = (content - 'feedback')
    #- '{details,principles}' #- '{details,fundamentos}' #- '{details,actions}';
UPDATE ut_plan_exercises
SET content = (content - 'feedback')
    #- '{details,principles}' #- '{details,fundamentos}' #- '{details,actions}';
