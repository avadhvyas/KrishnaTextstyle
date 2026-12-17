-- Department Master table with Active/Inactive & Delete support
create table if not exists departments (
  id bigint generated always as identity primary key,
  name text unique not null,
  is_active boolean not null default true
);

alter table departments enable row level security;
drop policy if exists p on departments;
create policy p on departments for select to authenticated using (true);

insert into departments(name, is_active) values
  ('HR', true),
  ('Finance', true),
  ('Sales', true),
  ('IT', true),
  ('Operations', true),
  ('Administration', true)
on conflict(name) do nothing;

grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;
