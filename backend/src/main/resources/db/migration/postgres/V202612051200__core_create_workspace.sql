CREATE TABLE workspace (
    id            VARCHAR(36)  NOT NULL PRIMARY KEY,
    workspace_key VARCHAR(64)  COLLATE "C" NOT NULL,
    name          VARCHAR(255) NOT NULL,
    name_key      VARCHAR(255) COLLATE "C" NOT NULL,
    description   TEXT,
    created_at    BIGINT       NOT NULL,
    updated_at    BIGINT       NOT NULL,
    version       INTEGER      NOT NULL,
    CONSTRAINT workspace_key_uq UNIQUE (workspace_key)
);
CREATE INDEX workspace_name_key_ix ON workspace (name_key);
