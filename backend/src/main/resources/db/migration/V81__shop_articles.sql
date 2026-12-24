-- The public Loja sells part of the equipment list: the admin picks which articles. "Esgotado", for the
-- whole article or some sizes, only applies to the Loja; families and coaches can still order.
ALTER TABLE equipment_items
    ADD COLUMN in_shop             boolean     NOT NULL DEFAULT FALSE,
    ADD COLUMN description         varchar(500),
    ADD COLUMN shop_sold_out       boolean     NOT NULL DEFAULT FALSE,
    ADD COLUMN shop_sold_out_sizes varchar[]   NOT NULL DEFAULT '{}',
    ADD CONSTRAINT equipment_items_shop_price CHECK (NOT in_shop OR price > 0);
