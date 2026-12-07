-- Routines that work with other routines and bots: a routine reads others' latest reports, runs after others finish,
-- or hands its report to another bot (chain), and each run keeps its report and how far down a chain it ran.
ALTER TABLE routines ADD COLUMN chain jsonb;
ALTER TABLE routine_runs ADD COLUMN report text;
ALTER TABLE routine_runs ADD COLUMN chain_hops integer NOT NULL DEFAULT 0;
