-- A technology is an entry of the workspace's catalogue. Elements and relationships refer to
-- it instead of spelling its name; name_key is the name in normalised form, unique per workspace.
-- aliases and tags are JSON arrays of text.
CREATE TABLE technology_technology (
    id              VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
    workspace_id    VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    name            VARCHAR(255) NOT NULL,
    name_key        VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    description     TEXT,
    category        VARCHAR(32),
    lifecycle       VARCHAR(16)  NOT NULL,
    radar           VARCHAR(16)  NOT NULL,
    icon            VARCHAR(32),
    website         TEXT,
    aliases         TEXT         NOT NULL,
    tags            TEXT         NOT NULL,
    notes           TEXT,
    radar_rationale TEXT,
    review_date     VARCHAR(10),
    created_at      BIGINT       NOT NULL,
    updated_at      BIGINT       NOT NULL,
    version         INTEGER      NOT NULL,
    CONSTRAINT technology_workspace_fk FOREIGN KEY (workspace_id) REFERENCES workspace (id) ON DELETE CASCADE,
    CONSTRAINT technology_name_uq UNIQUE (workspace_id, name_key)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Which technologies an element has, in the order given. A technology that is assigned cannot
-- be deleted: its foreign key has no ON DELETE.
CREATE TABLE model_element_technology (
    element_id    VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    technology_id VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    ordinal       INTEGER     NOT NULL,
    PRIMARY KEY (element_id, technology_id),
    CONSTRAINT model_element_technology_owner_fk FOREIGN KEY (element_id) REFERENCES model_element (id) ON DELETE CASCADE,
    CONSTRAINT model_element_technology_technology_fk FOREIGN KEY (technology_id) REFERENCES technology_technology (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX model_element_technology_ix ON model_element_technology (technology_id);

-- The same for a relationship.
CREATE TABLE model_relationship_technology (
    relationship_id VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    technology_id   VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    ordinal         INTEGER     NOT NULL,
    PRIMARY KEY (relationship_id, technology_id),
    CONSTRAINT model_relationship_technology_owner_fk FOREIGN KEY (relationship_id) REFERENCES model_relationship (id) ON DELETE CASCADE,
    CONSTRAINT model_relationship_technology_technology_fk FOREIGN KEY (technology_id) REFERENCES technology_technology (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE INDEX model_relationship_technology_ix ON model_relationship_technology (technology_id);

-- The technology texts stay as they were, under another name, as the record of what the next
-- migration made of them. Nothing reads or writes these columns afterwards.
ALTER TABLE model_element RENAME COLUMN technology TO technology_before_catalogue;
ALTER TABLE model_relationship RENAME COLUMN technology TO technology_before_catalogue;
