-- A routine that watches a page, feed or price: what it watches, and what its last check read (compared next time).
ALTER TABLE routines ADD COLUMN watch jsonb;
ALTER TABLE routines ADD COLUMN watch_state jsonb;
