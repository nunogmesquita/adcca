-- Physical monitoring and parent heights no longer depend on a per-athlete consent answer.
ALTER TABLE enrollment_submissions
    DROP COLUMN consent_physical,
    DROP COLUMN consent_physical_at,
    DROP COLUMN consent_physical_by,
    DROP COLUMN consent_physical_wording,
    DROP COLUMN consent_parent_heights,
    DROP COLUMN consent_parent_heights_at,
    DROP COLUMN consent_parent_heights_by,
    DROP COLUMN consent_parent_heights_wording;
