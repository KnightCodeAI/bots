-- What a routine already reported or skipped (an email, a post, a listing), by a key the bot chose, so a later run
-- reports only new items. A run's decisions are saved when it ends without failing; rows older than 30 days go.

CREATE TABLE routine_items (
  routine_id text NOT NULL REFERENCES routines (id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  key text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('reported', 'skipped')),
  note text,
  decided_at bigint NOT NULL,
  PRIMARY KEY (routine_id, key)
);
CREATE INDEX routine_items_by_age ON routine_items (routine_id, decided_at);

ALTER TABLE routine_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY routine_items_account ON routine_items USING (account_id = app_account_id()) WITH CHECK (account_id = app_account_id());
CREATE POLICY routine_items_system ON routine_items USING (app_system()) WITH CHECK (app_system());
GRANT SELECT, INSERT, UPDATE, DELETE ON routine_items TO bots_app;
