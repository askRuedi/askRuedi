-- A named group of elements that share a parent: people and software systems of the
-- workspace, the containers of a software system, or the components of a container.
-- scope_id is what the name is unique within: the parent, or the workspace.
CREATE TABLE model_group (
    id           VARCHAR(36)  NOT NULL PRIMARY KEY,
    workspace_id VARCHAR(36)  NOT NULL,
    parent_id    VARCHAR(36),
    scope_id     VARCHAR(36)  NOT NULL,
    name         VARCHAR(255) NOT NULL,
    name_key     VARCHAR(255) COLLATE "C" NOT NULL,
    created_at   BIGINT       NOT NULL,
    updated_at   BIGINT       NOT NULL,
    version      INTEGER      NOT NULL,
    CONSTRAINT model_group_workspace_fk FOREIGN KEY (workspace_id) REFERENCES workspace (id) ON DELETE CASCADE,
    CONSTRAINT model_group_parent_fk FOREIGN KEY (parent_id) REFERENCES model_element (id) ON DELETE CASCADE,
    CONSTRAINT model_group_name_uq UNIQUE (workspace_id, scope_id, name_key)
);

CREATE INDEX model_group_parent_ix ON model_group (parent_id);

-- An element is in at most one group. Deleting the group leaves the element ungrouped.
ALTER TABLE model_element
    ADD COLUMN group_id VARCHAR(36),
    ADD CONSTRAINT model_element_group_fk FOREIGN KEY (group_id) REFERENCES model_group (id) ON DELETE SET NULL;

CREATE INDEX model_element_group_ix ON model_element (group_id);
