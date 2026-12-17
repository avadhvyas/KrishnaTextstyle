-- Simple Salary Payment & Report table
create table if not exists salary_payments (
  id bigint generated always as identity primary key,
  employee_id bigint not null references employees(id) on delete cascade,
  paid_date date not null,
  amount numeric(12,2) not null check (amount >= 0),
  note text,
  created_at timestamptz default now()
);

alter table salary_payments enable row level security;
drop policy if exists p on salary_payments;
create policy p on salary_payments for select using (has_perm('salary', 'view') or has_perm('salary_report', 'view'));

insert into menus(menu_name, menu_key, route, icon, sort_order) values
  ('Salary', 'salary', '/salary', 'wallet', 6),
  ('Salary Report', 'salary_report', '/salary-report', 'file-bar-chart', 7)
on conflict(menu_key) do update
  set menu_name = excluded.menu_name,
      route = excluded.route,
      icon = excluded.icon,
      sort_order = excluded.sort_order;

update menus set sort_order = 8 where menu_key = 'holidays';
update menus set sort_order = 9 where menu_key = 'settings';
update menus set sort_order = 10 where menu_key = 'um';

insert into role_permissions(role_id, menu_id, can_view, can_add, can_edit, can_delete, can_export)
select r.id, m.id, true, true, true, true, true
from roles r, menus m
where r.role_name = 'Admin' and m.menu_key in ('salary', 'salary_report')
on conflict(role_id, menu_id) do update
  set can_view = true, can_add = true, can_edit = true, can_delete = true, can_export = true;

grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;
