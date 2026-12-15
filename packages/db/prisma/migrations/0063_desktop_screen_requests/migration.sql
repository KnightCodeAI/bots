-- The desktop link carries screen requests (my_screen, my_screen_act) as their own kind.
ALTER TABLE desktop_requests DROP CONSTRAINT desktop_requests_kind_check;
ALTER TABLE desktop_requests ADD CONSTRAINT desktop_requests_kind_check CHECK (kind IN ('exec', 'tunnel', 'screen'));
