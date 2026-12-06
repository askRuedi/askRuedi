-- Elements get a parent, a technology and a scope: what their name is unique within
-- (the parent, or the workspace for top-level elements). Location becomes optional,
-- because containers and components take theirs from their software system.
ALTER TABLE model_element
    ADD COLUMN technology VARCHAR(255) NULL,
    ADD COLUMN parent_id  VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
    ADD COLUMN scope_id   VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
    MODIFY COLUMN location VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL;

UPDATE model_element SET scope_id = workspace_id;

ALTER TABLE model_element
    MODIFY COLUMN scope_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL;

-- The workspace foreign key leans on the old unique index, so the new one comes first.
ALTER TABLE model_element
    ADD CONSTRAINT model_element_scope_name_uq UNIQUE (workspace_id, scope_id, kind, name_key);
ALTER TABLE model_element DROP INDEX model_element_name_uq;
ALTER TABLE model_element RENAME INDEX model_element_scope_name_uq TO model_element_name_uq;

ALTER TABLE model_element
    ADD CONSTRAINT model_element_parent_fk FOREIGN KEY (parent_id) REFERENCES model_element (id) ON DELETE CASCADE;
