-- The base colour of the workspace's model elements, one of the names the service knows.
-- Green, the brand's, unless chosen otherwise.
ALTER TABLE workspace ADD COLUMN colour VARCHAR(16) NOT NULL DEFAULT 'green';
