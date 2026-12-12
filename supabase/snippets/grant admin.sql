update public.account_access
set role = 'admin'
where user_id = '4c671d9e-e91a-4c61-aee5-657171469dce'
  and status = 'active'
returning user_id, role, status;