-- Per bell notification kind: whether the admin bell (and dashboard) shows it, and whether the
-- club's notification address gets an email when a new one appears. A kind without a row is shown
-- and not emailed.
CREATE TABLE admin_notification_preferences (
    kind     varchar(40) PRIMARY KEY,
    in_bell  boolean NOT NULL DEFAULT true,
    by_email boolean NOT NULL DEFAULT false
);

-- The items already emailed, per kind, so each new one is emailed once. Items that leave the bell
-- are dropped, so one that comes back is emailed again.
CREATE TABLE admin_notification_emailed (
    kind       varchar(40)  NOT NULL,
    item_key   varchar(200) NOT NULL,
    emailed_at timestamptz  NOT NULL DEFAULT now(),
    PRIMARY KEY (kind, item_key)
);
