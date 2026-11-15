-- The team gallery: albums of photos and videos that a team's staff share with the parents of the
-- athletes on that team. An album can belong to several teams of the same activity (a tournament
-- with two squads). The files themselves are documents (GALLERY_ALBUM / GALLERY_MEDIA, GALLERY_THUMB).

CREATE TABLE gallery_albums (
    id uuid PRIMARY KEY,
    title varchar(120) NOT NULL,
    taken_on date NOT NULL,
    cover_item_id uuid,
    created_by_name varchar(255),
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

CREATE TABLE gallery_album_teams (
    album_id uuid NOT NULL REFERENCES gallery_albums (id) ON DELETE CASCADE,
    team_id uuid NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    PRIMARY KEY (album_id, team_id)
);

CREATE INDEX idx_gallery_album_teams_team ON gallery_album_teams (team_id);

CREATE TABLE gallery_items (
    id uuid PRIMARY KEY,
    album_id uuid NOT NULL REFERENCES gallery_albums (id) ON DELETE CASCADE,
    kind varchar(10) NOT NULL CHECK (kind IN ('PHOTO', 'VIDEO')),
    status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE')),
    media_document_id uuid NOT NULL,
    thumb_document_id uuid NOT NULL,
    width integer,
    height integer,
    duration_seconds integer,
    size_bytes bigint NOT NULL,
    uploaded_by_name varchar(255),
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

CREATE INDEX idx_gallery_items_album ON gallery_items (album_id, status);

ALTER TABLE gallery_albums
    ADD CONSTRAINT fk_gallery_albums_cover FOREIGN KEY (cover_item_id) REFERENCES gallery_items (id) ON DELETE SET NULL;

-- When a parent last opened a team's gallery; albums added after it show as new.
CREATE TABLE parent_gallery_seen (
    id uuid PRIMARY KEY,
    parent_id uuid NOT NULL REFERENCES parents (id) ON DELETE CASCADE,
    team_id uuid NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
    seen_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    UNIQUE (parent_id, team_id)
);

-- A document type holds one file per owner unless listed here; an album holds many photos and videos.
DROP INDEX uq_documents_non_news_image_slot;
CREATE UNIQUE INDEX uq_documents_non_news_image_slot ON documents USING btree (entity_type, entity_id, doc_type)
    WHERE NOT (entity_type = 'NEWS' AND doc_type = 'NEWS_IMAGE')
      AND doc_type NOT IN (
          'EXERCISE_DIAGRAM', 'COACH_RESOURCE', 'MEDICAL_CLEARANCE', 'INVOICE_DOCUMENT', 'GALLERY_MEDIA', 'GALLERY_THUMB'
      );
