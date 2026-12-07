-- MySQL indexes the columns of a foreign key by itself, so the indexes the other databases get
-- from CREATE INDEX are not written here.
-- A view is a saved C4 diagram of a workspace's model. scope_id is the software system or
-- container it is about; it is empty for a system landscape. The views of a workspace have
-- unique names, compared in the normalised form name_key.
CREATE TABLE views_view (
    id           VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
    workspace_id VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    kind         VARCHAR(32)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    scope_id     VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
    name         VARCHAR(255) NOT NULL,
    name_key     VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    description  TEXT,
    created_at   BIGINT       NOT NULL,
    updated_at   BIGINT       NOT NULL,
    version      INTEGER      NOT NULL,
    CONSTRAINT views_view_workspace_fk FOREIGN KEY (workspace_id) REFERENCES workspace (id) ON DELETE CASCADE,
    CONSTRAINT views_view_scope_fk FOREIGN KEY (scope_id) REFERENCES model_element (id) ON DELETE CASCADE,
    CONSTRAINT views_view_name_uq UNIQUE (workspace_id, name_key)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- What is on a view. origin says how the element got there: by the rule that made the view
-- ('rule'), by hand ('hand'), or it was taken off by hand ('removed'; such a row has no
-- position and is not on the view). x and y are the top-left corner of the card.
CREATE TABLE views_view_element (
    view_id    VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    element_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    x          INTEGER,
    y          INTEGER,
    origin     VARCHAR(8)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    PRIMARY KEY (view_id, element_id),
    CONSTRAINT views_view_element_view_fk FOREIGN KEY (view_id) REFERENCES views_view (id) ON DELETE CASCADE,
    CONSTRAINT views_view_element_element_fk FOREIGN KEY (element_id) REFERENCES model_element (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- The sides of a card a relationship's line attaches to on one view, once set by hand.
CREATE TABLE views_view_relationship (
    view_id         VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    relationship_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    source_side     VARCHAR(6) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
    target_side     VARCHAR(6) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
    PRIMARY KEY (view_id, relationship_id),
    CONSTRAINT views_view_relationship_view_fk FOREIGN KEY (view_id) REFERENCES views_view (id) ON DELETE CASCADE,
    CONSTRAINT views_view_relationship_relationship_fk FOREIGN KEY (relationship_id) REFERENCES model_relationship (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
