-- A team's own WhatsApp group. Null follows the group of its activity, so existing teams keep theirs.
ALTER TABLE teams
    ADD COLUMN whatsapp_group_link varchar(500);
