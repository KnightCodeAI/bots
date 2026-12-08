-- Other sites a saved login may fill on (a single sign-on page), each allowed by the owner on an approval card.
ALTER TABLE vault_items ADD COLUMN also_origins text[] NOT NULL DEFAULT '{}';
