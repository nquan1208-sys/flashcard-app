update public.account_access
set role = 'admin'
where user_id = 'eb59a5de-78f0-4dd0-9cc5-8e51876188d4'
  and status = 'active'
returning user_id, role, status;