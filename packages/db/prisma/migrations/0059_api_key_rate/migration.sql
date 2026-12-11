-- The per-key request limit counts in the key's row, so every API process shares one count: the window's start and
-- the requests made in it.
ALTER TABLE api_keys ADD COLUMN window_started_at bigint;
ALTER TABLE api_keys ADD COLUMN window_requests integer NOT NULL DEFAULT 0;
