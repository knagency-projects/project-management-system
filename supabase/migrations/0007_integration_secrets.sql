-- DeepSeek joins the integrations list (project briefs).
alter table public.integrations drop constraint if exists integrations_provider_check;
alter table public.integrations add constraint integrations_provider_check check (provider in ('zoom','fathom','email','deepseek','telegram'));
insert into public.integrations (provider, status) values ('deepseek', 'needs_setup') on conflict (provider) do nothing;
alter table public.integrations add column if not exists tested_at timestamptz;

-- What has been saved for each integration. Secret values live encrypted in Vault; only the last 4 characters are kept here.
create table if not exists public.integration_fields (
  provider text not null references public.integrations(provider) on delete cascade,
  field text not null,
  is_secret boolean not null,
  value text,
  last4 text,
  vault_id uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.members(id),
  primary key (provider, field),
  check (not is_secret or value is null)
);
alter table public.integration_fields enable row level security;
revoke all on public.integration_fields from anon;
create policy "owner reads integration fields" on public.integration_fields for select to authenticated using (public.is_owner());

create or replace function public.save_integration_field(p_provider text, p_field text, p_value text, p_secret boolean)
returns void language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid; v_name text := 'integration:' || p_provider || ':' || p_field; v text := nullif(trim(p_value), '');
begin
  if not public.is_owner() then raise exception 'Only the owner can change integrations.'; end if;
  if not exists (select 1 from public.integrations where provider = p_provider) then raise exception 'Unknown integration.'; end if;
  if p_secret then
    if v is null then return; end if;
    select id into v_id from vault.secrets where name = v_name;
    if v_id is null then v_id := vault.create_secret(v, v_name, 'KN Agency integration secret');
    else perform vault.update_secret(v_id, v, v_name); end if;
    insert into public.integration_fields (provider, field, is_secret, value, last4, vault_id, updated_by)
    values (p_provider, p_field, true, null, right(v, 4), v_id, public.current_member_id())
    on conflict (provider, field) do update set is_secret = true, value = null, last4 = excluded.last4, vault_id = excluded.vault_id, updated_at = now(), updated_by = excluded.updated_by;
  else
    insert into public.integration_fields (provider, field, is_secret, value, updated_by)
    values (p_provider, p_field, false, v, public.current_member_id())
    on conflict (provider, field) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
  end if;
  update public.integrations set status = 'needs_setup', note = 'Saved. Run a test to connect.', tested_at = null where provider = p_provider;
end $$;

create or replace function public.clear_integration_field(p_provider text, p_field text)
returns void language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid;
begin
  if not public.is_owner() then raise exception 'Only the owner can change integrations.'; end if;
  select vault_id into v_id from public.integration_fields where provider = p_provider and field = p_field;
  if v_id is not null then delete from vault.secrets where id = v_id; end if;
  delete from public.integration_fields where provider = p_provider and field = p_field;
  update public.integrations set status = 'needs_setup', note = null, tested_at = null where provider = p_provider;
end $$;

create or replace function public.integration_config(p_provider text)
returns jsonb language sql security definer set search_path = public, vault as $$
  select coalesce(jsonb_object_agg(f.field, case when f.is_secret then d.decrypted_secret else f.value end), '{}'::jsonb)
  from public.integration_fields f left join vault.decrypted_secrets d on d.id = f.vault_id
  where f.provider = p_provider;
$$;

create or replace function public.set_integration_status(p_provider text, p_status text, p_note text)
returns void language sql security definer set search_path = public as $$
  update public.integrations set status = p_status, note = p_note, tested_at = now() where provider = p_provider;
$$;

revoke all on function public.save_integration_field(text, text, text, boolean) from public, anon;
grant execute on function public.save_integration_field(text, text, text, boolean) to authenticated;
revoke all on function public.clear_integration_field(text, text) from public, anon;
grant execute on function public.clear_integration_field(text, text) to authenticated;
revoke all on function public.integration_config(text) from public, anon, authenticated;
grant execute on function public.integration_config(text) to service_role;
revoke all on function public.set_integration_status(text, text, text) from public, anon, authenticated;
grant execute on function public.set_integration_status(text, text, text) to service_role;
