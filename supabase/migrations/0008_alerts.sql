-- In-app alerts. Written only by database triggers and the timed job, so every change is covered
-- no matter where it was made. Each person sees and marks read only their own alerts.

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  kind text not null,               -- assigned, lead, stage, health, next_step, delivered, extension, call, due, overdue, quick_win, completed
  tone text not null default 'gray' check (tone in ('red','amber','blue','green','gray')),
  title text not null,
  body text,
  link text,
  actor_id uuid references public.members(id) on delete set null,
  dedupe_key text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists alerts_member_recent on public.alerts (member_id, created_at desc);
create unique index if not exists alerts_dedupe on public.alerts (member_id, dedupe_key) where dedupe_key is not null;

alter table public.alerts enable row level security;
revoke all on public.alerts from anon, authenticated;
grant select on public.alerts to authenticated;
grant update (read_at) on public.alerts to authenticated;
create policy "read own alerts" on public.alerts for select to authenticated using (member_id = public.current_member_id());
create policy "mark own alerts read" on public.alerts for update to authenticated using (member_id = public.current_member_id()) with check (member_id = public.current_member_id());

-- Live updates in the browser.
alter publication supabase_realtime add table public.alerts;

create or replace function public.stage_name(n int) returns text language sql immutable as $$
  select (array['Onboarding','Context discovery','Deploy on client server','Building and configuration','Testing and refinement',
                'First demo','Feedback and revisions','Final demo','Payment clearance','Training and handover','Completed'])[n];
$$;

create or replace function public.first_name(p_member uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce(split_part(full_name, ' ', 1), 'Someone') from public.members where id = p_member;
$$;

-- Everyone who should hear about a project: its lead, the people on it, and the owner.
create or replace function public.project_people(p_project uuid) returns setof uuid language sql stable security definer set search_path = public as $$
  select distinct m.id from public.members m
  where m.status = 'active' and (
    m.role = 'owner'
    or m.id = (select lead_id from public.projects where id = p_project)
    or m.id in (select member_id from public.project_members where project_id = p_project)
  );
$$;

-- One alert for one person. Never alerts people about their own actions; dedupe_key stops repeats.
create or replace function public.push_alert(p_member uuid, p_project uuid, p_kind text, p_tone text, p_title text, p_body text, p_dedupe text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_actor uuid := public.current_member_id();
begin
  if p_member is null or p_member = v_actor then return; end if;
  if not exists (select 1 from public.members where id = p_member and status = 'active') then return; end if;
  insert into public.alerts (member_id, project_id, kind, tone, title, body, link, actor_id, dedupe_key)
  values (p_member, p_project, p_kind, p_tone, p_title, p_body, case when p_project is null then null else '/projects/' || p_project end, v_actor, p_dedupe)
  on conflict (member_id, dedupe_key) where dedupe_key is not null do nothing;
end $$;

create or replace function public.push_project_alert(p_project uuid, p_kind text, p_tone text, p_title text, p_body text, p_dedupe text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  for r in select * from public.project_people(p_project) loop
    perform public.push_alert(r, p_project, p_kind, p_tone, p_title, p_body, p_dedupe);
  end loop;
end $$;

-- Projects: new lead, stage moves, health changes, next step owner, completion.
create or replace function public.alerts_on_project() returns trigger language plpgsql security definer set search_path = public as $$
declare who text := coalesce(public.first_name(public.current_member_id()), 'Someone');
begin
  if tg_op = 'INSERT' then
    perform public.push_alert(new.lead_id, new.id, 'lead', 'green', 'You''re leading a new project', new.name || ': ' || who || ' made you the project lead.');
    return null;
  end if;

  if new.lead_id is distinct from old.lead_id and new.lead_id is not null then
    perform public.push_alert(new.lead_id, new.id, 'lead', 'green', 'You''re now leading ' || new.name, who || ' made you the project lead.');
  end if;

  if new.stage <> old.stage then
    if new.stage = 11 then
      perform public.push_project_alert(new.id, 'completed', 'green', new.name || ' is complete', who || ' marked the project as completed. Nice work, everyone.');
    else
      perform public.push_project_alert(new.id, 'stage', 'blue', new.name || ' moved to ' || public.stage_name(new.stage),
        who || ' moved it from ' || public.stage_name(old.stage) || ' to ' || public.stage_name(new.stage) || '.');
    end if;
  end if;

  if new.health <> old.health then
    if new.health = 'blocked' then
      perform public.push_project_alert(new.id, 'health', 'red', new.name || ' is blocked', coalesce(new.waiting_reason, who || ' marked the project as blocked.'));
    elsif new.health = 'at_risk' then
      perform public.push_project_alert(new.id, 'health', 'amber', new.name || ' is at risk', who || ' marked the project as at risk.');
    elsif old.health in ('blocked','at_risk') then
      perform public.push_project_alert(new.id, 'health', 'green', new.name || ' is back on track', who || ' marked the project as on track.');
    end if;
  end if;

  if new.next_action_owner is distinct from old.next_action_owner or (new.next_action is distinct from old.next_action and new.next_action_owner is not null) then
    if new.next_action is not null then
      perform public.push_alert(new.next_action_owner, new.id, 'next_step', 'amber', 'New next step for you', new.name || ': ' || new.next_action);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists alerts_on_project on public.projects;
create trigger alerts_on_project after insert or update on public.projects for each row execute function public.alerts_on_project();

-- Added to a project.
create or replace function public.alerts_on_project_member() returns trigger language plpgsql security definer set search_path = public as $$
declare p record; who text := coalesce(public.first_name(public.current_member_id()), 'Someone');
begin
  select id, name, lead_id into p from public.projects where id = new.project_id;
  if new.member_id = p.lead_id then return null; end if;
  perform public.push_alert(new.member_id, p.id, 'assigned', 'green', 'You''ve been added to ' || p.name, who || ' added you to this project. Open it to see the next step.');
  return null;
end $$;
drop trigger if exists alerts_on_project_member on public.project_members;
create trigger alerts_on_project_member after insert on public.project_members for each row execute function public.alerts_on_project_member();

-- Deliverables delivered.
create or replace function public.alerts_on_deliverable() returns trigger language plpgsql security definer set search_path = public as $$
declare pname text; who text := coalesce(public.first_name(public.current_member_id()), 'Someone');
begin
  if new.state = 'delivered' and old.state <> 'delivered' then
    select name into pname from public.projects where id = new.project_id;
    perform public.push_project_alert(new.project_id, 'delivered', 'green',
      case when new.is_quick_win then 'Quick win delivered on ' || pname else 'Deliverable done on ' || pname end,
      who || ' delivered "' || new.name || '".');
  end if;
  return null;
end $$;
drop trigger if exists alerts_on_deliverable on public.deliverables;
create trigger alerts_on_deliverable after update on public.deliverables for each row execute function public.alerts_on_deliverable();

-- Extensions: owner hears about requests; everyone hears the decision.
create or replace function public.alerts_on_extension() returns trigger language plpgsql security definer set search_path = public as $$
declare pname text; owner_id uuid; who text := coalesce(public.first_name(public.current_member_id()), 'Someone');
begin
  select name into pname from public.projects where id = new.project_id;
  if tg_op = 'INSERT' then
    select id into owner_id from public.members where role = 'owner';
    perform public.push_alert(owner_id, new.project_id, 'extension', 'amber', 'New date requested on ' || pname,
      who || ' asked to move the final date to ' || to_char(new.proposed_date, 'Dy DD Mon') || '. Reason: ' || new.reason);
  elsif new.status <> old.status and new.status in ('agreed','declined') then
    perform public.push_project_alert(new.project_id, 'extension', case when new.status = 'agreed' then 'green' else 'gray' end,
      case when new.status = 'agreed' then 'New final date agreed on ' || pname else 'Date change declined on ' || pname end,
      case when new.status = 'agreed' then 'The final date is now ' || to_char(new.proposed_date, 'Dy DD Mon') || '.' else 'The final date stays the same.' end);
  end if;
  return null;
end $$;
drop trigger if exists alerts_on_extension on public.extensions;
create trigger alerts_on_extension after insert or update on public.extensions for each row execute function public.alerts_on_extension();

-- Calls booked.
create or replace function public.alerts_on_meeting() returns trigger language plpgsql security definer set search_path = public as $$
declare pname text; who text := coalesce(public.first_name(public.current_member_id()), 'Someone');
begin
  select name into pname from public.projects where id = new.project_id;
  perform public.push_project_alert(new.project_id, 'call', 'blue', new.purpose || ' call booked for ' || pname,
    who || ' booked it for ' || to_char(new.starts_at at time zone 'Africa/Lagos', 'Dy DD Mon, HH24:MI') || ' (Lagos time).');
  return null;
end $$;
drop trigger if exists alerts_on_meeting on public.meetings;
create trigger alerts_on_meeting after insert on public.meetings for each row execute function public.alerts_on_meeting();

-- Working days from a to b (Mon to Fri), negative if b is before a.
create or replace function public.working_days_between(a date, b date) returns int language sql immutable as $$
  select case when b >= a then
    (select count(*)::int from generate_series(a + 1, b, interval '1 day') d where extract(isodow from d) < 6)
  else
    -(select count(*)::int from generate_series(b + 1, a, interval '1 day') d where extract(isodow from d) < 6)
  end;
$$;

-- Timed alerts: due soon, overdue, quick win at risk or late. Safe to run often; each alert is sent once.
create or replace function public.run_timed_alerts() returns int language plpgsql security definer set search_path = public as $$
declare p record; today date := (now() at time zone 'Africa/Lagos')::date; d int; h numeric; n int := 0;
begin
  for p in select * from public.projects where lifecycle = 'active' loop
    if p.final_date is not null and p.final_date_agreed then
      d := public.working_days_between(today, p.final_date);
      if d between 0 and 2 then
        perform public.push_project_alert(p.id, 'due', 'amber',
          p.name || case when d = 0 then ' is due today' when d = 1 then ' is due tomorrow' else ' is due in 2 working days' end,
          'Final date: ' || to_char(p.final_date, 'Dy DD Mon') || '. Next step: ' || coalesce(p.next_action, 'not set'),
          'due:' || p.id || ':' || p.final_date || ':' || d);
        n := n + 1;
      elsif d < 0 then
        perform public.push_project_alert(p.id, 'overdue', 'red', p.name || ' is overdue',
          'The agreed final date (' || to_char(p.final_date, 'Dy DD Mon') || ') has passed. Agree a new date with the client or finish today.',
          'overdue:' || p.id || ':' || p.final_date);
        n := n + 1;
      end if;
    end if;
    if p.context_call_completed_at is not null and not exists (
      select 1 from public.deliverables where project_id = p.id and is_quick_win and state = 'delivered') then
      h := extract(epoch from now() - p.context_call_completed_at) / 3600;
      if h >= 48 then
        perform public.push_project_alert(p.id, 'quick_win', 'red', 'Quick win is late on ' || p.name, 'It''s been over 48 hours since the discovery call.', 'qw48:' || p.id);
        n := n + 1;
      elsif h >= 30 then
        perform public.push_project_alert(p.id, 'quick_win', 'amber', 'Quick win due soon on ' || p.name, round(48 - h) || ' hours left of the 48-hour window.', 'qw30:' || p.id);
        n := n + 1;
      end if;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.run_timed_alerts() from public, anon, authenticated;
revoke all on function public.push_alert(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.push_project_alert(uuid, text, text, text, text, text) from public, anon, authenticated;

-- Mark everything read in one go.
create or replace function public.mark_all_alerts_read() returns void language sql security definer set search_path = public as $$
  update public.alerts set read_at = now() where member_id = public.current_member_id() and read_at is null;
$$;
revoke all on function public.mark_all_alerts_read() from public, anon;
grant execute on function public.mark_all_alerts_read() to authenticated;
revoke all on function public.project_people(uuid) from public, anon, authenticated;
revoke all on function public.first_name(uuid) from public, anon, authenticated;
