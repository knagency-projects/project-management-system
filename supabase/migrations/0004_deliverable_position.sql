-- Keep deliverables in the order they were entered.
alter table public.deliverables add column if not exists position int not null default 0;
