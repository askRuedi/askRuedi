-- A line attaches at one of sixteen points of a card: a side and how far along it, in percent
-- (empty with a side means its middle). routing is how the line runs on this view; empty is
-- the default.
ALTER TABLE views_view_relationship ADD COLUMN source_at INTEGER;
ALTER TABLE views_view_relationship ADD COLUMN target_at INTEGER;
ALTER TABLE views_view_relationship ADD COLUMN routing VARCHAR(16);
