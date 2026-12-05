CREATE TABLE workspace (
    id            VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
    workspace_key VARCHAR(64)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    name          VARCHAR(255) NOT NULL,
    name_key      VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    description   TEXT,
    created_at    BIGINT       NOT NULL,
    updated_at    BIGINT       NOT NULL,
    version       INTEGER      NOT NULL,
    CONSTRAINT workspace_key_uq UNIQUE (workspace_key)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
CREATE INDEX workspace_name_key_ix ON workspace (name_key);
