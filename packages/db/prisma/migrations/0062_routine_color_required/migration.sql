-- Every routine has a colour: one left without (none is expected after 0048) takes the palette by its account's
-- creation order, as 0048 did, and the column becomes required.
UPDATE routines
SET color = (ARRAY['blue', 'orange', 'violet', 'green', 'pink', 'teal', 'yellow', 'red', 'indigo', 'lime', 'magenta', 'sky', 'brown', 'slate'])[((ordered.position - 1) % 14) + 1]
FROM (SELECT id, row_number() OVER (PARTITION BY account_id ORDER BY created_at, id) AS position FROM routines) AS ordered
WHERE routines.id = ordered.id AND routines.color IS NULL;

ALTER TABLE routines ALTER COLUMN color SET NOT NULL;
