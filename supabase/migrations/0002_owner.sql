-- Bootstrap the single owner. Change the email here (and in the members table) if Kenny signs in with a different address.
insert into public.members (email, full_name, role, status, title, location)
values ('kennethnwokoye@gmail.com', 'Kenny Nwokoye', 'owner', 'invited', 'Founder', 'Nigeria')
on conflict (email) do nothing;
