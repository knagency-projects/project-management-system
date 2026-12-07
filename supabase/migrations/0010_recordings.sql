-- Call recordings that Fathom sends us. Matched to a project automatically where possible.
create table if not exists public.recordings (
  id uuid primary key default gen_random_uuid(),
  fathom_recording_id bigint unique not null,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  meeting_title text,
  url text,
  share_url text,
  meeting_url text,
  started_at timestamptz,
  ended_at timestamptz,
  summary text,
  action_items jsonb not null default '[]',
  transcript jsonb,
  invitees jsonb not null default '[]',
  recorded_by jsonb,
  match_note text,
  created_at timestamptz not null default now()
);
create index if not exists recordings_project on public.recordings (project_id, started_at desc);

alter table public.recordings enable row level security;
revoke all on public.recordings from anon;
create policy "members read recordings" on public.recordings for select to authenticated using (public.is_member());
create policy "owner files recordings" on public.recordings for update to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner deletes recordings" on public.recordings for delete to authenticated using (public.is_owner());
-- No insert policy: only the Fathom webhook (server side) adds recordings.

-- Tell the project's people when a recording lands on (or is moved to) their project.
create or replace function public.alerts_on_recording() returns trigger language plpgsql security definer set search_path = public as $$
declare pname text;
begin
  if new.project_id is null then return null; end if;
  if tg_op = 'UPDATE' and new.project_id is not distinct from old.project_id then return null; end if;
  select name into pname from public.projects where id = new.project_id;
  perform public.push_project_alert(new.project_id, 'recording', 'blue', 'Call recording ready for ' || pname,
    coalesce(new.meeting_title, new.title) || ' is in. Open the project to read the summary and action items.',
    'rec:' || new.id || ':' || new.project_id);
  return null;
end $$;
drop trigger if exists alerts_on_recording on public.recordings;
create trigger alerts_on_recording after insert or update of project_id on public.recordings for each row execute function public.alerts_on_recording();
