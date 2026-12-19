-- An owner's message in a group waits until a run takes it, is kept once per request, and a turn records how far the
-- member had read, so a message that comes while the group answers is neither lost nor skipped.
ALTER TABLE group_messages ADD COLUMN request_id text, ADD COLUMN waiting boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX group_messages_by_request ON group_messages (group_id, request_id);
ALTER TABLE group_turns ADD COLUMN seen integer;
