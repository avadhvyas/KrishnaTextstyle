-- Upgrade schema for full Excel-style Employee Attendance & Salary Management System

-- 1. Employee Master fields
alter table employees add column if not exists department text not null default 'IT';
alter table employees add column if not exists designation text not null default 'Staff';
alter table employees add column if not exists joining_date date;
alter table employees add column if not exists monthly_salary numeric(12,2) not null default 0;
alter table employees add column if not exists working_hours numeric(4,2) not null default 8;
alter table employees add column if not exists weekly_off text not null default 'Sunday';

-- 2. Attendance status & metrics
alter table attendance alter column punch_in drop not null;
alter table attendance add column if not exists status text not null default 'P';
alter table attendance drop constraint if exists attendance_status_check;
alter table attendance add constraint attendance_status_check
  check (status in ('P', 'A', 'HD', 'PL', 'UL', 'H', 'WO'));
alter table attendance add column if not exists is_manual boolean not null default false;
alter table attendance add column if not exists marked_by uuid references profiles(id);
alter table attendance add column if not exists note text;
alter table attendance add column if not exists late_minutes int not null default 0;
alter table attendance add column if not exists overtime_minutes int not null default 0;

-- 3. Holidays table
create table if not exists holidays (
  id bigint generated always as identity primary key,
  holiday_date date unique not null,
  name text not null
);
alter table holidays enable row level security;
drop policy if exists p on holidays;
create policy p on holidays for select to authenticated using (true);

-- 4. Attendance Settings additions
alter table attendance_settings add column if not exists company_name text not null default 'Your Company Name Pvt. Ltd.';
alter table attendance_settings add column if not exists default_working_hours numeric(4,2) not null default 8;
alter table attendance_settings add column if not exists half_day_value numeric(3,2) not null default 0.5;
alter table attendance_settings add column if not exists departments text[] not null default array['HR','Finance','Sales','IT','Operations','Administration'];

-- 5. Menus matching the Excel workbook structure
update menus set menu_name = 'Dashboard', sort_order = 1 where menu_key = 'punch';

insert into menus(menu_name, menu_key, route, icon, sort_order) values
  ('Employee Master', 'employees', '/employees', 'id-card', 2),
  ('Daily Attendance', 'attendance', '/attendance', 'calendar-check', 3),
  ('Monthly Summary', 'monthly_summary', '/monthly-summary', 'file-bar-chart', 4),
  ('Monthly Report', 'monthly_report', '/monthly-report', 'calendar-days', 5),
  ('Holidays', 'holidays', '/holidays', 'palmtree', 6),
  ('Settings', 'settings', '/settings', 'settings', 7)
on conflict(menu_key) do update
  set menu_name = excluded.menu_name,
      route = excluded.route,
      icon = excluded.icon,
      sort_order = excluded.sort_order;

update menus set sort_order = 8 where menu_key = 'um';

-- Grant Admin role access to these menus
insert into role_permissions(role_id, menu_id, can_view, can_add, can_edit, can_delete, can_export)
select r.id, m.id, true, true, true, true, true
from roles r, menus m
where r.role_name = 'Admin'
  and m.menu_key in ('attendance','employees','monthly_summary','monthly_report','holidays','settings')
on conflict(role_id, menu_id) do update
  set can_view = true, can_add = true, can_edit = true, can_delete = true, can_export = true;

-- Grants on public schema
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
