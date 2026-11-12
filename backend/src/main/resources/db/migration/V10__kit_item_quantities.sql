-- How many of an item one kit holds (two T-shirts and a sweatshirt). An item with no row here
-- counts once, so existing kits are unchanged.
CREATE TABLE equipment_kit_item_quantities (
    kit_name character varying(100) NOT NULL
        REFERENCES equipment_kit_groups (name) ON UPDATE CASCADE ON DELETE CASCADE,
    item_id uuid NOT NULL REFERENCES equipment_items (id) ON DELETE CASCADE,
    quantity integer NOT NULL CHECK (quantity BETWEEN 2 AND 10),
    PRIMARY KEY (kit_name, item_id)
);
