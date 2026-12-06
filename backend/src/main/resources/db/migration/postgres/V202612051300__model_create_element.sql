CREATE TABLE model_element (
    id           VARCHAR(36)  NOT NULL PRIMARY KEY,
    workspace_id VARCHAR(36)  NOT NULL,
    kind         VARCHAR(32)  COLLATE "C" NOT NULL,
    name         VARCHAR(255) NOT NULL,
    name_key     VARCHAR(255) COLLATE "C" NOT NULL,
    description  TEXT,
    location     VARCHAR(16)  COLLATE "C" NOT NULL,
    created_at   BIGINT       NOT NULL,
    updated_at   BIGINT       NOT NULL,
    version      INTEGER      NOT NULL,
    CONSTRAINT model_element_workspace_fk FOREIGN KEY (workspace_id) REFERENCES workspace (id) ON DELETE CASCADE,
    CONSTRAINT model_element_name_uq UNIQUE (workspace_id, kind, name_key)
);
