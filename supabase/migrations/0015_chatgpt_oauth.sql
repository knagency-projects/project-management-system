-- Sign in with ChatGPT: short-lived sign-in attempts, and a way for the server (not people) to store the tokens it receives.
create table if not exists public.oauth_states (
  state text primary key,
  provider text not null,
  verifier text not null,
  nonce text not null,
  member_id uuid not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.oauth_states enable row level security;
revoke all on public.oauth_states from anon, authenticated;

create or replace function public.service_save_integration_field(p_provider text, p_field text, p_value text, p_secret boolean)
returns void language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid; v_name text := 'integration:' || p_provider || ':' || p_field; v text := nullif(trim(p_value), '');
begin
  if v is null then
    select vault_id into v_id from public.integration_fields where provider = p_provider and field = p_field;
    if v_id is not null then delete from vault.secrets where id = v_id; end if;
    delete from public.integration_fields where provider = p_provider and field = p_field;
    return;
  end if;
  if p_secret then
    select id into v_id from vault.secrets where name = v_name;
    if v_id is null then v_id := vault.create_secret(v, v_name, 'KN Agency integration secret');
    else perform vault.update_secret(v_id, v, v_name); end if;
    insert into public.integration_fields (provider, field, is_secret, value, last4, vault_id)
    values (p_provider, p_field, true, null, right(v, 4), v_id)
    on conflict (provider, field) do update set is_secret = true, value = null, last4 = excluded.last4, vault_id = excluded.vault_id, updated_at = now();
  else
    insert into public.integration_fields (provider, field, is_secret, value)
    values (p_provider, p_field, false, v)
    on conflict (provider, field) do update set value = excluded.value, updated_at = now();
  end if;
end $$;
revoke all on function public.service_save_integration_field(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.service_save_integration_field(text, text, text, boolean) to service_role;
