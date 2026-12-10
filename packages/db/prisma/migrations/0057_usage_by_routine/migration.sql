-- What each routine run cost: usage rows looked up by routine and time.
CREATE INDEX usage_by_routine ON usage (routine_id, at) WHERE routine_id IS NOT NULL;
