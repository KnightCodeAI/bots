-- A bot's settings history began with the empty defaults it had before its first settings were written. A new bot's
-- first settings are now inserted without a history row, so the rows recorded before that are removed.
DELETE FROM bot_settings_history WHERE version = 1 AND coalesce(value->>'instructions', '') = '';
