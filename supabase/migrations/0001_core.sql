-- KN Agency Project Workspace: core schema (R1)
create extension if not exists citext;

-- ---------- people
create table public.members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  email citext unique not null,
  full_name text not null,
  role text not null default 'team' check (role in ('owner','team')),
  status text not null default 'invited' check (status in ('invited','active','deactivated')),
  title text,
  location text,
  invited_by uuid references public.members(id),
  created_at timestamptz not null default now()
);
create unique index one_owner on public.members ((role)) where role = 'owner';

create or replace function public.current_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.members where user_id = auth.uid() and status = 'active'
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and status = 'active')
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and status = 'active' and role = 'owner')
$$;

-- invite-only: only emails already listed as members may create an auth account
create or replace function public.guard_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.members where email = new.email and status in ('invited','active')) then
    raise exception 'This email has not been invited to the KN Agency workspace';
  end if;
  return new;
end $$;
create trigger guard_signup before insert on auth.users for each row execute function public.guard_signup();

create or replace function public.link_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.members set user_id = new.id, status = 'active'
   where email = new.email and status in ('invited','active');
  return new;
end $$;
create trigger link_member after insert on auth.users for each row execute function public.link_member();

-- ---------- clients
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text,
  website text,
  notes text,
  created_at timestamptz not null default now()
);
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  full_name text not null,
  role text,
  email citext,
  phone text,
  is_decision_maker boolean not null default false,
  gets_updates boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id),
  name text not null,
  kind text not null default 'agent' check (kind in ('agent','other')),
  scope text,
  lead_id uuid references public.members(id),
  lifecycle text not null default 'active' check (lifecycle in ('active','on_hold','completed','cancelled')),
  stage int not null default 1 check (stage between 1 and 11),
  health text not null default 'on_track' check (health in ('on_track','at_risk','blocked')),
  waiting_on text not null default 'none' check (waiting_on in ('none','client','team','provider')),
  waiting_reason text,
  next_action text,
  next_action_owner uuid references public.members(id),
  deposit_confirmed_at timestamptz not null,
  timeline_mode text not null default 'standard' check (timeline_mode in ('standard','custom')),
  preferred_date date,
  final_date date,
  final_date_agreed boolean not null default false,
  context_call_completed_at timestamptz,
  handover_cleared boolean not null default false,
  completed_at timestamptz,
  version int not null default 1,
  created_by uuid references public.members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.project_members (
  project_id uuid references public.projects(id) on delete cascade,
  member_id uuid references public.members(id) on delete cascade,
  primary key (project_id, member_id)
);
create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  kind text not null default 'agent',
  owner_id uuid references public.members(id),
  state text not null default 'not_started' check (state in ('not_started','building','testing','delivered','removed')),
  is_quick_win boolean not null default false,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  stage int not null check (stage between 1 and 11),
  title text not null,
  assignee_id uuid references public.members(id),
  status text not null default 'pending' check (status in ('pending','done','na')),
  na_reason text,
  waiting_on_client boolean not null default false,
  done_by uuid references public.members(id),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'na' or coalesce(length(trim(na_reason)), 0) > 0)
);
create table public.stage_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  from_stage int not null,
  to_stage int not null,
  notes text,
  actor_id uuid references public.members(id),
  created_at timestamptz not null default now()
);
create table public.extensions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  prior_date date,
  proposed_date date not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending','agreed','declined','withdrawn')),
  evidence text,
  requested_by uuid references public.members(id),
  decided_by uuid references public.members(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  purpose text not null,
  host_id uuid references public.members(id),
  starts_at timestamptz not null,
  duration_min int not null default 45,
  status text not null default 'requested' check (status in ('requested','booked','unknown','started','ended','cancelled')),
  zoom_meeting_id text,
  join_url text,
  created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  transition_key text not null,
  recipients jsonb not null default '[]',
  subject text not null,
  body text not null,
  status text not null default 'queued' check (status in ('queued','submitted','delivered','bounced','failed','unknown')),
  provider_ref text,
  created_by uuid references public.members(id),
  created_at timestamptz not null default now(),
  unique (project_id, transition_key)
);
create table public.activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  actor_id uuid references public.members(id),
  summary text not null,
  created_at timestamptz not null default now()
);
create table public.integrations (
  provider text primary key check (provider in ('zoom','fathom','email','telegram')),
  status text not null default 'needs_setup' check (status in ('connected','syncing','needs_setup','error','disconnected','coming_soon')),
  note text,
  last_sync_at timestamptz
);
insert into public.integrations (provider, status, note) values
 ('zoom','needs_setup','Add the Zoom Server-to-Server app keys'),
 ('fathom','needs_setup','Add the Fathom API key'),
 ('email','needs_setup','Verify the sending domain in Amazon SES'),
 ('telegram','coming_soon','Planned for Release 3');

-- ---------- owner-only money
create table public.commercials (
  project_id uuid primary key references public.projects(id) on delete cascade,
  contract_value_minor bigint not null check (contract_value_minor >= 0),
  currency text not null default 'NGN',
  terms text,
  maintenance_terms text,
  updated_at timestamptz not null default now()
);
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null check (kind in ('deposit','part','final')),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'NGN',
  received_on date not null,
  confirmed_on date not null,
  reference text,
  recorded_by uuid references public.members(id),
  created_at timestamptz not null default now()
);

-- ---------- rules enforced in the database
create or replace function public.guard_project() returns trigger
language plpgsql security definer set search_path = public as $$
declare open_items int; undelivered int;
begin
  if not public.is_owner() then
    if tg_op = 'INSERT' then
      raise exception 'Only the owner can confirm a deposit and open a project';
    end if;
    if new.handover_cleared is distinct from old.handover_cleared then
      raise exception 'Only the owner can confirm payment clearance';
    end if;
    if new.deposit_confirmed_at is distinct from old.deposit_confirmed_at then
      raise exception 'Only the owner can change the deposit date';
    end if;
  end if;
  if tg_op = 'UPDATE' then
    if new.stage >= 10 and not new.handover_cleared then
      raise exception 'Final payment must be cleared before training and handover';
    end if;
    if new.stage = 11 and old.stage <> 11 then
      select count(*) into undelivered from public.deliverables where project_id = new.id and state not in ('delivered','removed');
      if undelivered > 0 then raise exception 'Every deliverable must be delivered or removed from scope first'; end if;
      new.lifecycle := 'completed';
      new.completed_at := coalesce(new.completed_at, now());
    end if;
    if new.stage > old.stage then
      select count(*) into open_items from public.checklist_items where project_id = new.id and stage = old.stage and status = 'pending';
      if open_items > 0 then raise exception 'Mark every checklist item in this stage as done or not needed first'; end if;
    end if;
    new.version := old.version + 1;
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger guard_project before insert or update on public.projects for each row execute function public.guard_project();

create or replace function public.guard_extension() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'agreed' and old.status <> 'agreed' then
    if coalesce(length(trim(new.evidence)), 0) = 0 then
      raise exception 'Add the client''s agreement before marking it agreed';
    end if;
    new.decided_at := now();
    update public.projects set final_date = new.proposed_date, final_date_agreed = true where id = new.project_id;
  end if;
  return new;
end $$;
create trigger guard_extension before update on public.extensions for each row execute function public.guard_extension();

-- ---------- row level security
do $$
declare t text;
begin
  foreach t in array array['clients','contacts','projects','project_members','deliverables','checklist_items','stage_events','extensions','meetings','notifications','activity'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (public.is_member())', t);
    execute format('create policy "members add" on public.%I for insert to authenticated with check (public.is_member())', t);
    execute format('create policy "members edit" on public.%I for update to authenticated using (public.is_member()) with check (public.is_member())', t);
    execute format('create policy "owner deletes" on public.%I for delete to authenticated using (public.is_owner())', t);
  end loop;
  foreach t in array array['commercials','payments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner only" on public.%I for all to authenticated using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

alter table public.members enable row level security;
create policy "members read" on public.members for select to authenticated using (public.is_member());
create policy "owner manages" on public.members for all to authenticated using (public.is_owner()) with check (public.is_owner() and role = 'team' or public.is_owner() and user_id = auth.uid());

alter table public.integrations enable row level security;
create policy "members read" on public.integrations for select to authenticated using (public.is_member());
create policy "owner manages" on public.integrations for update to authenticated using (public.is_owner()) with check (public.is_owner());

revoke all on all tables in schema public from anon;
revoke execute on function public.guard_signup() from anon, authenticated, public;
revoke execute on function public.link_member() from anon, authenticated, public;
