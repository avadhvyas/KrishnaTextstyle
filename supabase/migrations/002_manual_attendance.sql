-- Support manual Present (P) and Absent (A) attendance marking
alter table attendance alter column punch_in drop not null;
alter table attendance add column if not exists status text not null default 'P' check (status in ('P', 'A'));
alter table attendance add column if not exists is_manual boolean not null default false;
alter table attendance add column if not exists marked_by uuid references profiles(id);
alter table attendance add column if not exists note text;

-- Add Attendance menu item
insert into menus(menu_name, menu_key, route, icon, sort_order)
values('Attendance', 'attendance', '/attendance', 'calendar-check', 2)
on conflict(menu_key) do update
  set route = excluded.route,
      menu_name = excluded.menu_name,
      icon = excluded.icon;

-- Grant Admin role access to Attendance management
insert into role_permissions(role_id, menu_id, can_view, can_add, can_edit, can_export)
select r.id, m.id, true, true, true, true
from roles r, menus m
where r.role_name = 'Admin' and m.menu_key = 'attendance'
on conflict(role_id, menu_id) do update
  set can_view = true,
      can_add = true,
      can_edit = true,
      can_export = true;

-- Ensure API roles have table/sequence access
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
