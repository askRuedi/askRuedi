-- Whether a person or software system is outside the organisation the workspace describes is a
-- plain yes or no, not a choice between two words: external is true or false. It stays empty for
-- kinds it does not apply to.
ALTER TABLE model_element ADD COLUMN external BOOLEAN NULL;
UPDATE model_element SET external = CASE WHEN ownership = 'external' THEN TRUE ELSE FALSE END WHERE ownership IS NOT NULL;
ALTER TABLE model_element DROP COLUMN ownership;
