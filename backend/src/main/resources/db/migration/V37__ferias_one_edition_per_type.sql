-- One Férias edition of each type (September, Christmas, Easter, Summer) per season: the admin page
-- and the public cards show a single edition per type.
CREATE UNIQUE INDEX uq_ferias_editions_season_type ON ferias_desportivas_editions (season, type);
