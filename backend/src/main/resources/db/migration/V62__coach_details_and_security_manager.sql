-- The TPTD has a validity again (V44 dropped it; old dates are not recovered). Everyone on the
-- technical team can have an address and a profession, and any of them may be a Gestor de Segurança.
ALTER TABLE coaches
    ADD COLUMN tptd_validity DATE,
    ADD COLUMN address VARCHAR(255),
    ADD COLUMN postal_code VARCHAR(8),
    ADD COLUMN city VARCHAR(100),
    ADD COLUMN profession VARCHAR(100),
    ADD COLUMN security_manager BOOLEAN NOT NULL DEFAULT FALSE;
