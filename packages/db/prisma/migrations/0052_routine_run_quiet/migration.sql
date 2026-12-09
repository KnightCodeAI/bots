-- A run that found nothing the owner needs to hear: told apart from one that failed or reported, so a quiet routine
-- can be told from a dead one.
ALTER TABLE routine_runs ADD COLUMN quiet boolean NOT NULL DEFAULT false;
