-- The attribute that says whether a person or software system is inside or outside the organisation
-- the workspace describes was called location. It is a matter of who owns the thing, not of where it is.
ALTER TABLE model_element RENAME COLUMN location TO ownership;
