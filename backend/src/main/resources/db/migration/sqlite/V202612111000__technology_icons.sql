-- A technology's icon is now a reference: a name of the old closed list, a logo of the library
-- ('devicon:angular') or an uploaded picture ('upload:<id>'). The last is longer than 32 characters.
-- SQLite does not hold a text to its declared length, so the icon column needs no change here.

-- The starter a technology was made from, so that the same starter is not suggested for it again.
ALTER TABLE technology_technology ADD COLUMN starter VARCHAR(64);

-- An uploaded icon: the record of one file in the file storage. storage_key names the file
-- there; it is made by the server and is no path of the machine.
CREATE TABLE technology_icon (
    id           VARCHAR(36)  NOT NULL PRIMARY KEY,
    workspace_id VARCHAR(36)  NOT NULL,
    storage_key  VARCHAR(255) NOT NULL,
    media_type   VARCHAR(64)  NOT NULL,
    size         BIGINT       NOT NULL,
    width        INTEGER      NOT NULL,
    height       INTEGER      NOT NULL,
    created_at   BIGINT       NOT NULL,
    CONSTRAINT technology_icon_workspace_fk FOREIGN KEY (workspace_id) REFERENCES workspace (id) ON DELETE CASCADE
);
