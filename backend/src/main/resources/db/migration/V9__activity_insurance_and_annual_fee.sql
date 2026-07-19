-- Add optional insurance fee and annual enrollment fee columns to activities
ALTER TABLE activities ADD COLUMN insurance_fee DECIMAL(10,2);
ALTER TABLE activities ADD COLUMN annual_enrollment_fee DECIMAL(10,2);
