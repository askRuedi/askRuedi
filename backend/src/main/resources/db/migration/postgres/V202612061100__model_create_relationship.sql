-- A relationship points from one element to another. description_key is the description in
-- normalised form, for searching; description_hash is its SHA-256, short enough to be part
-- of a unique constraint on every database.
CREATE TABLE model_relationship (
    id               VARCHAR(36)  NOT NULL PRIMARY KEY,
    workspace_id     VARCHAR(36)  NOT NULL,
    source_id        VARCHAR(36)  NOT NULL,
    target_id        VARCHAR(36)  NOT NULL,
    description      TEXT,
    description_key  TEXT         COLLATE "C" NOT NULL,
    description_hash VARCHAR(64)  COLLATE "C" NOT NULL,
    technology       VARCHAR(255),
    created_at       BIGINT       NOT NULL,
    updated_at       BIGINT       NOT NULL,
    version          INTEGER      NOT NULL,
    CONSTRAINT model_relationship_workspace_fk FOREIGN KEY (workspace_id) REFERENCES workspace (id) ON DELETE CASCADE,
    CONSTRAINT model_relationship_source_fk FOREIGN KEY (source_id) REFERENCES model_element (id) ON DELETE CASCADE,
    CONSTRAINT model_relationship_target_fk FOREIGN KEY (target_id) REFERENCES model_element (id) ON DELETE CASCADE,
    CONSTRAINT model_relationship_uq UNIQUE (source_id, target_id, description_hash)
);

CREATE INDEX model_relationship_target_ix ON model_relationship (target_id);
CREATE INDEX model_relationship_workspace_ix ON model_relationship (workspace_id);
