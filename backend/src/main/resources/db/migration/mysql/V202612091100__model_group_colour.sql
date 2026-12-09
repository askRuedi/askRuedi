-- The colour a group gives its members, one of the names the service knows; none: the workspace's colour.
ALTER TABLE model_group ADD COLUMN colour VARCHAR(16) NULL;
