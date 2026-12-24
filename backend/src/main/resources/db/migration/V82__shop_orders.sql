-- Orders placed in the public Loja by people without an account. Lines keep a copy of the article's name,
-- size and price. Name, email and phone are nullable because they are erased (anonymized_at) on request
-- or 30 days after an unpaid order lapses.
CREATE SEQUENCE shop_order_number_seq;

CREATE TABLE shop_orders (
    id                   uuid           NOT NULL PRIMARY KEY,
    order_number         varchar(20)    NOT NULL UNIQUE,
    access_token         varchar(64)    NOT NULL UNIQUE,
    client_request_id    uuid           NOT NULL UNIQUE,
    buyer_name           varchar(255),
    buyer_email          varchar(255),
    buyer_phone          varchar(20),
    items                jsonb          NOT NULL,
    total_amount         numeric(10, 2) NOT NULL CHECK (total_amount > 0),
    status               varchar(20)    NOT NULL,
    payment_status       varchar(20)    NOT NULL,
    expires_at           timestamptz    NOT NULL,
    paid_at              timestamptz,
    pickup_email_sent_at timestamptz,
    anonymized_at        timestamptz,
    version              bigint         NOT NULL DEFAULT 0,
    created_at           timestamptz    NOT NULL,
    updated_at           timestamptz    NOT NULL
);

CREATE INDEX idx_shop_orders_payment_status ON shop_orders (payment_status, status);
CREATE INDEX idx_shop_orders_paid_at ON shop_orders (paid_at);

-- Money the club owes a Loja buyer, paid back by hand.
CREATE TABLE shop_refunds (
    id            uuid           NOT NULL PRIMARY KEY,
    shop_order_id uuid           NOT NULL REFERENCES shop_orders (id),
    source        varchar(20)    NOT NULL,
    amount        numeric(10, 2) NOT NULL CHECK (amount > 0),
    reason        varchar(500)   NOT NULL,
    refunded_at   timestamptz,
    refunded_by   varchar(255),
    version       bigint         NOT NULL DEFAULT 0,
    created_at    timestamptz    NOT NULL
);

CREATE INDEX idx_shop_refunds_order ON shop_refunds (shop_order_id);
CREATE INDEX idx_shop_refunds_pending ON shop_refunds (created_at) WHERE refunded_at IS NULL;
