-- What a container is, when it is one of the usual things (a database, an AI agent, a web app ...).
-- Only containers have one; the service keeps the values to the list it knows.
ALTER TABLE model_element ADD COLUMN container_type VARCHAR(32) NULL;
