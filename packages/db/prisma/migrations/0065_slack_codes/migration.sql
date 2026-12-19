-- The codes Slack sent back after an approval, stored hashed, so that none is accepted twice.
CREATE TABLE slack_codes (
  code_hash text PRIMARY KEY,
  seen_at bigint NOT NULL
);
CREATE INDEX slack_codes_seen_at ON slack_codes (seen_at);
ALTER TABLE slack_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY slack_codes_system ON slack_codes USING (app_system()) WITH CHECK (app_system());
GRANT SELECT, INSERT, DELETE ON slack_codes TO bots_app;
