-- KN Agent: one shared memory, chats from the dashboard and Telegram, approval-gated actions.

-- Composio joins the integrations list; Telegram moves out of "coming soon".
alter table public.integrations drop constraint if exists integrations_provider_check;
alter table public.integrations add constraint integrations_provider_check check (provider in ('zoom','fathom','email','deepseek','telegram','composio'));
insert into public.integrations (provider, status) values ('composio', 'needs_setup') on conflict (provider) do nothing;
update public.integrations set status = 'needs_setup', note = null where provider = 'telegram' and status = 'coming_soon';

-- Is this member on this project (lead, collaborator or owner)?
create or replace function public.member_on_project(p_member uuid, p_project uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members m where m.id = p_member and m.role = 'owner' and m.status = 'active')
      or exists (select 1 from public.projects p where p.id = p_project and p.lead_id = p_member)
      or exists (select 1 from public.project_members pm where pm.project_id = p_project and pm.member_id = p_member);
$$;

-- ---------- chats
create table if not exists public.agent_threads (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null default 'New chat',
  source text not null default 'dashboard' check (source in ('dashboard','telegram')),
  status text not null default 'idle' check (status in ('idle','thinking','error')),
  status_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agent_threads_member on public.agent_threads (member_id, updated_at desc);

create table if not exists public.agent_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.agent_threads(id) on delete cascade,
  role text not null check (role in ('user','assistant','tool')),
  content text not null default '',
  source text not null default 'dashboard' check (source in ('dashboard','telegram')),
  tool_calls jsonb,
  tool_call_id text,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists agent_messages_thread on public.agent_messages (thread_id, created_at);

-- ---------- one shared memory
create table if not exists public.agent_memories (
  id uuid primary key default gen_random_uuid(),
  content text not null check (length(trim(content)) between 3 and 600),
  category text not null default 'general' check (category in ('preference','client','project','team','general')),
  source text not null default 'dashboard' check (source in ('dashboard','telegram','fathom','manual')),
  project_id uuid references public.projects(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  owner_only boolean not null default false,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists agent_memories_recent on public.agent_memories (updated_at desc);

-- ---------- actions that wait for a person's OK
create table if not exists public.agent_actions (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.agent_threads(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  kind text not null check (kind in ('app','book_call','move_stage')),
  title text not null,
  details jsonb not null default '[]',
  preview text,
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending','running','done','failed','declined','expired')),
  result text,
  telegram_message_id bigint,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists agent_actions_thread on public.agent_actions (thread_id, created_at);

-- ---------- Telegram
create table if not exists public.agent_telegram_links (
  member_id uuid primary key references public.members(id) on delete cascade,
  telegram_user_id bigint not null unique,
  chat_id bigint not null,
  username text,
  current_thread_id uuid references public.agent_threads(id) on delete set null,
  linked_at timestamptz not null default now()
);
create table if not exists public.agent_link_codes (
  code text primary key,
  member_id uuid not null references public.members(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '15 minutes'
);

-- ---------- which connected apps the agent may use
create table if not exists public.agent_apps (
  toolkit text primary key,
  name text not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------- row level security
alter table public.agent_threads enable row level security;
alter table public.agent_messages enable row level security;
alter table public.agent_memories enable row level security;
alter table public.agent_actions enable row level security;
alter table public.agent_telegram_links enable row level security;
alter table public.agent_link_codes enable row level security;
alter table public.agent_apps enable row level security;
revoke all on public.agent_link_codes from anon, authenticated;

-- Your chats are yours. The agent itself writes with the service key.
create policy "own threads read" on public.agent_threads for select to authenticated using (member_id = public.current_member_id());
create policy "own threads rename" on public.agent_threads for update to authenticated using (member_id = public.current_member_id()) with check (member_id = public.current_member_id());
create policy "own threads delete" on public.agent_threads for delete to authenticated using (member_id = public.current_member_id());
create policy "own messages read" on public.agent_messages for select to authenticated
  using (exists (select 1 from public.agent_threads t where t.id = thread_id and t.member_id = public.current_member_id()));
create policy "own actions read" on public.agent_actions for select to authenticated using (member_id = public.current_member_id());

-- Memory: everyone shares it, except owner-only items and projects you're not on.
create policy "memory read" on public.agent_memories for select to authenticated using (
  public.is_owner() or (public.is_member() and not owner_only and (project_id is null or public.member_on_project(public.current_member_id(), project_id))));
create policy "memory add" on public.agent_memories for insert to authenticated with check (
  public.is_member() and created_by = public.current_member_id() and (public.is_owner() or not owner_only));
create policy "memory edit" on public.agent_memories for update to authenticated
  using (public.is_owner() or created_by = public.current_member_id())
  with check (public.is_owner() or (created_by = public.current_member_id() and not owner_only));
create policy "memory delete" on public.agent_memories for delete to authenticated using (public.is_owner() or created_by = public.current_member_id());

create policy "own telegram link" on public.agent_telegram_links for select to authenticated using (member_id = public.current_member_id() or public.is_owner());
create policy "unlink" on public.agent_telegram_links for delete to authenticated using (member_id = public.current_member_id() or public.is_owner());

create policy "apps read" on public.agent_apps for select to authenticated using (public.is_member());
create policy "owner switches apps" on public.agent_apps for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- Live updates in the chat window.
alter publication supabase_realtime add table public.agent_messages;
alter publication supabase_realtime add table public.agent_threads;
alter publication supabase_realtime add table public.agent_actions;

-- Signed-out visitors can't call the project check.
revoke all on function public.member_on_project(uuid, uuid) from public, anon;
grant execute on function public.member_on_project(uuid, uuid) to authenticated, service_role;
