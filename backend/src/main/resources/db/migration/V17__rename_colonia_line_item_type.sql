-- LineItemType.COLONIA was renamed to COLONIAS; the enum is stored by name.
UPDATE invoice_line_items SET type = 'COLONIAS' WHERE type = 'COLONIA';
