-- Add 'note' column to sign_events once (idempotent)
alter table public.sign_events add column if not exists note text;
