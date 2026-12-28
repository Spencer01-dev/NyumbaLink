-- Run in the Supabase SQL editor. Makes this the only admin account.
update public.profiles set role = 'tenant' where role = 'admin' and lower(email) <> 'muneneoscar599@gmail.com';
update public.profiles set role = 'admin', status = 'active' where lower(email) = 'muneneoscar599@gmail.com';
select email, role, status from public.profiles where role = 'admin';
