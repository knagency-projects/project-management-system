-- Client milestone emails: outbox columns, an owner-only On/Off switch, and a sender that runs every minute.

-- On/Off per integration. Client email starts Off: nothing reaches a client until the owner turns it on.
alter table public.integrations add column if not exists enabled boolean not null default false;

alter table public.notifications add column if not exists attempts int not null default 0;
alter table public.notifications add column if not exists last_error text;
alter table public.notifications add column if not exists sent_at timestamptz;
alter table public.notifications add column if not exists stage int;
alter table public.notifications drop constraint if exists notifications_status_check;
alter table public.notifications add constraint notifications_status_check
  check (status in ('queued','sending','submitted','delivered','bounced','failed','cancelled','unknown'));

-- Only the sender (server) and these functions change an email's status.
drop policy if exists "members edit" on public.notifications;

create or replace function public.set_integration_enabled(p_provider text, p_enabled boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Only the owner can switch this on or off.'; end if;
  update public.integrations set enabled = p_enabled where provider = p_provider;
end $$;
revoke all on function public.set_integration_enabled(text, boolean) from public, anon;
grant execute on function public.set_integration_enabled(text, boolean) to authenticated;

create or replace function public.cancel_client_email(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.notifications set status = 'cancelled'
   where id = p_id and status in ('queued','failed') and (public.is_owner() or created_by = public.current_member_id());
  if not found then raise exception 'This email can''t be cancelled (it may already be sent).'; end if;
end $$;
create or replace function public.retry_client_email(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Only the owner can resend emails.'; end if;
  update public.notifications set status = 'queued', attempts = 0, last_error = null where id = p_id and status in ('failed','cancelled');
end $$;
revoke all on function public.cancel_client_email(uuid) from public, anon;
grant execute on function public.cancel_client_email(uuid) to authenticated;
revoke all on function public.retry_client_email(uuid) from public, anon;
grant execute on function public.retry_client_email(uuid) to authenticated;

-- A private token so only our own scheduler can trigger the sender.
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'internal:cron_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'internal:cron_token', 'Lets the scheduler call the email sender');
  end if;
end $$;

-- Called every minute: wakes the sender only if email is switched on and something is waiting.
create or replace function public.kick_email_sender() returns void language plpgsql security definer set search_path = public, vault, extensions as $$
declare tok text;
begin
  if not exists (select 1 from public.integrations where provider = 'email' and enabled) then return; end if;
  if not exists (select 1 from public.notifications where status = 'queued') then return; end if;
  select decrypted_secret into tok from vault.decrypted_secrets where name = 'internal:cron_token';
  perform net.http_post(
    url := 'https://anepzldzhsaykolcukbn.supabase.co/functions/v1/send-client-emails',
    body := '{"mode":"outbox"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-token', tok)
  );
end $$;
revoke all on function public.kick_email_sender() from public, anon, authenticated;

-- Lets the sender check the scheduler's token without exposing it.
create or replace function public.check_cron_token(p_token text) returns boolean language sql security definer set search_path = public, vault as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'internal:cron_token' and decrypted_secret = p_token);
$$;
revoke all on function public.check_cron_token(text) from public, anon, authenticated;
grant execute on function public.check_cron_token(text) to service_role;

select cron.schedule('kn-client-emails', '* * * * *', 'select public.kick_email_sender()');
