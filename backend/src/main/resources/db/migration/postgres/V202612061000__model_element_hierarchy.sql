-- Elements get a parent, a technology and a scope: what their name is unique within
-- (the parent, or the workspace for top-level elements). Location becomes optional,
-- because containers and components take theirs from their software system.
ALTER TABLE model_element
    ADD COLUMN technology VARCHAR(255),
    ADD COLUMN parent_id  VARCHAR(36),
    ADD COLUMN scope_id   VARCHAR(36);

UPDATE model_element SET scope_id = workspace_id;

ALTER TABLE model_element
    ALTER COLUMN scope_id SET NOT NULL,
    ALTER COLUMN location DROP NOT NULL;

ALTER TABLE model_element DROP CONSTRAINT model_element_name_uq;
ALTER TABLE model_element
    ADD CONSTRAINT model_element_name_uq UNIQUE (workspace_id, scope_id, kind, name_key);

ALTER TABLE model_element
    ADD CONSTRAINT model_element_parent_fk FOREIGN KEY (parent_id) REFERENCES model_element (id) ON DELETE CASCADE;

CREATE INDEX model_element_parent_ix ON model_element (parent_id);
