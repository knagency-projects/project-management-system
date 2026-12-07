-- Track whether a member has created their own password after their first code sign-in.
alter table public.members add column if not exists password_set boolean not null default false;

create or replace function public.mark_password_set()
returns void language sql security definer set search_path = public as $$
  update public.members set password_set = true where user_id = auth.uid();
$$;
revoke all on function public.mark_password_set() from public, anon;
grant execute on function public.mark_password_set() to authenticated;
