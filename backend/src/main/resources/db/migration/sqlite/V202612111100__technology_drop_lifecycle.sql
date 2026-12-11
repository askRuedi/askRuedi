-- A technology no longer has a lifecycle: the radar says the same. Where a technology had a
-- lifecycle and no recommendation, the recommendation takes its place; "planned" names no ring
-- and is dropped. A recommendation someone gave is never changed.
UPDATE technology_technology SET radar = 'hold' WHERE radar = 'unclassified' AND lifecycle IN ('deprecated', 'retired');
UPDATE technology_technology SET radar = 'adopt' WHERE radar = 'unclassified' AND lifecycle = 'active';

ALTER TABLE technology_technology DROP COLUMN lifecycle;
