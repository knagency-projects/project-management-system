-- Profile fields a member manages themselves.
alter table public.members add column if not exists avatar_url text;
alter table public.members add column if not exists profile_done boolean not null default false;

-- Members can only change their own name, role title and photo, through this function.
create or replace function public.update_my_profile(p_full_name text, p_title text, p_avatar_url text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(length(trim(p_full_name)), 0) = 0 then raise exception 'Add your name.'; end if;
  if p_avatar_url is not null and p_avatar_url not like 'https://anepzldzhsaykolcukbn.supabase.co/storage/v1/object/public/avatars/' || auth.uid()::text || '/%' then
    raise exception 'That photo could not be used. Please upload it again.';
  end if;
  update public.members
     set full_name = trim(p_full_name), title = nullif(trim(p_title), ''), avatar_url = p_avatar_url, profile_done = true
   where user_id = auth.uid() and status = 'active';
end $$;
revoke all on function public.update_my_profile(text, text, text) from public, anon;
grant execute on function public.update_my_profile(text, text, text) to authenticated;

-- Photo storage: viewable by link, each person writes only inside their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create policy "members upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
create policy "members replace own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "members delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
