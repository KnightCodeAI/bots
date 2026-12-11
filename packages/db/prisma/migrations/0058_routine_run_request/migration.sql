-- Each routine run is ended by its own input: the request id that started it. Rows written before this have none and
-- are marked legacy, the only rows the idle sweep may still end.
ALTER TABLE routine_runs ADD COLUMN request_id text;
ALTER TABLE routine_runs ADD COLUMN legacy boolean NOT NULL DEFAULT false;
UPDATE routine_runs SET legacy = true;
CREATE UNIQUE INDEX routine_runs_by_request ON routine_runs (request_id) WHERE request_id IS NOT NULL;
ALTER TABLE routine_runs ADD CONSTRAINT routine_runs_request_or_legacy CHECK (legacy OR request_id IS NOT NULL);
