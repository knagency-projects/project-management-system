-- Honorific for client contacts (Mr, Mrs, Dr...).
alter table public.contacts add column if not exists title text;
