-- Model calls made beside a run (reviews, recall, notes, summaries, routing): they cost, but are not runs.
ALTER TABLE usage ADD COLUMN helper boolean NOT NULL DEFAULT false;
