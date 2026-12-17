-- Store admin-assigned password for non-admin users (visible only to admin via service role)
alter table profiles add column if not exists portal_password text;
