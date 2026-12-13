-- Launch hardening. These constants read no tables, but a pinned search_path keeps the Supabase
-- security advisor clean (lint 0011_function_search_path_mutable).
alter function private.deposit_bps() set search_path = '';
alter function private.hold_minutes() set search_path = '';
