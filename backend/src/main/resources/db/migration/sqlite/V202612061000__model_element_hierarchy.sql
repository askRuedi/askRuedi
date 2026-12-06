-- Elements get a parent, a technology and a scope: what their name is unique within
-- (the parent, or the workspace for top-level elements). Location becomes optional,
-- because containers and components take theirs from their software system.
-- SQLite cannot change a constraint or a column's nullability, so the table is rebuilt.
-- Nothing references model_element yet.
CREATE TABLE model_element_new (
    id           VARCHAR(36)  NOT NULL PRIMARY KEY,
    workspace_id VARCHAR(36)  NOT NULL,
    kind         VARCHAR(32)  NOT NULL,
    name         VARCHAR(255) NOT NULL,
    name_key     VARCHAR(255) NOT NULL,
    description  TEXT,
    location     VARCHAR(16),
    technology   VARCHAR(255),
    parent_id    VARCHAR(36),
    scope_id     VARCHAR(36)  NOT NULL,
    created_at   BIGINT       NOT NULL,
    updated_at   BIGINT       NOT NULL,
    version      INTEGER      NOT NULL,
    CONSTRAINT model_element_workspace_fk FOREIGN KEY (workspace_id) REFERENCES workspace (id) ON DELETE CASCADE,
    CONSTRAINT model_element_parent_fk FOREIGN KEY (parent_id) REFERENCES model_element_new (id) ON DELETE CASCADE,
    CONSTRAINT model_element_name_uq UNIQUE (workspace_id, scope_id, kind, name_key)
);

INSERT INTO model_element_new (id, workspace_id, kind, name, name_key, description, location, technology, parent_id, scope_id, created_at, updated_at, version)
SELECT id, workspace_id, kind, name, name_key, description, location, NULL, NULL, workspace_id, created_at, updated_at, version
FROM model_element;

DROP TABLE model_element;

ALTER TABLE model_element_new RENAME TO model_element;

CREATE INDEX model_element_parent_ix ON model_element (parent_id);
