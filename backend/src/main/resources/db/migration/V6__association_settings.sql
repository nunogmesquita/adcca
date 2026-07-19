CREATE TABLE association_settings (
    id              BIGINT PRIMARY KEY DEFAULT 1,
    sibling_discount        NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    multi_activity_discount NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    coach_child_discount    NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    discounts_cumulative    BOOLEAN      NOT NULL DEFAULT FALSE,
    payment_day_of_month    INTEGER      NOT NULL DEFAULT 8,
    CONSTRAINT single_row CHECK (id = 1)
);

INSERT INTO association_settings (id) VALUES (1);
