-- Deployment: environments, and the columns the deployment kinds of element need.
CREATE TABLE model_deployment_environment (
    id           VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
    workspace_id VARCHAR(36)  CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    name         VARCHAR(255) NOT NULL,
    name_key     VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    description  TEXT,
    created_at   BIGINT       NOT NULL,
    updated_at   BIGINT       NOT NULL,
    version      INTEGER      NOT NULL,
    CONSTRAINT model_deployment_environment_workspace_fk FOREIGN KEY (workspace_id) REFERENCES workspace (id) ON DELETE CASCADE,
    CONSTRAINT model_deployment_environment_name_uq UNIQUE (workspace_id, name_key)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- Every deployment element belongs to one environment. An instance is an instance of a
-- software system or a container, and goes when that goes. instances says how many of a
-- deployment node there are: a number or a range such as 1..N.
ALTER TABLE model_element
    ADD COLUMN environment_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
    ADD COLUMN instance_of_id VARCHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
    ADD COLUMN instances      VARCHAR(32) NULL,
    ADD CONSTRAINT model_element_environment_fk FOREIGN KEY (environment_id) REFERENCES model_deployment_environment (id) ON DELETE CASCADE,
    ADD CONSTRAINT model_element_instance_of_fk FOREIGN KEY (instance_of_id) REFERENCES model_element (id) ON DELETE CASCADE;
