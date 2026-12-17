create table profiles(id uuid primary key references auth.users on delete cascade, full_name text not null, email text, is_active boolean not null default true);
create table employees(id bigint generated always as identity primary key, user_id uuid unique not null references profiles on delete restrict, full_name text not null, status text not null default 'active' check(status in('active','inactive')));
create table menus(id int generated always as identity primary key, parent_id int references menus on delete restrict, menu_name text not null, menu_key text unique not null, route text, icon text, sort_order int not null default 0, is_active boolean not null default true, created_at timestamptz default now());
create table roles(id int generated always as identity primary key, role_name text unique not null, description text, is_super boolean not null default false, is_active boolean not null default true);
create table user_roles(id bigint generated always as identity primary key, user_id uuid not null references profiles on delete cascade, role_id int not null references roles on delete restrict, unique(user_id,role_id));
create table role_permissions(id bigint generated always as identity primary key, role_id int not null references roles on delete cascade, menu_id int not null references menus on delete cascade,
 can_view bool not null default false, can_add bool not null default false, can_edit bool not null default false, can_delete bool not null default false, can_export bool not null default false, can_approve bool not null default false, can_print bool not null default false, unique(role_id,menu_id));
-- null = inherit from role, true = grant, false = deny
create table user_permissions(id bigint generated always as identity primary key, user_id uuid not null references profiles on delete cascade, menu_id int not null references menus on delete cascade,
 can_view bool, can_add bool, can_edit bool, can_delete bool, can_export bool, can_approve bool, can_print bool, unique(user_id,menu_id));
create table attendance_settings(id int primary key default 1 check(id=1), office_start time not null default '09:30', grace_minutes int not null default 10);
create table attendance(id bigint generated always as identity primary key, employee_id bigint not null references employees, work_date date not null, punch_in timestamptz not null, punch_out timestamptz, worked_minutes int, is_late bool not null, missed_punch_out bool not null default false, in_ip text, out_ip text, in_lat float8, in_lng float8, out_lat float8, out_lng float8, unique(employee_id,work_date));
create unique index one_open_session on attendance(employee_id) where punch_out is null and not missed_punch_out;
create table audit_logs(id bigint generated always as identity primary key, changed_by uuid, user_id uuid, old_value jsonb, new_value jsonb, ip text, created_at timestamptz default now());

create function has_perm(p_key text, p_action text) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from profiles where id=auth.uid() and is_active) and (
  exists(select 1 from user_roles ur join roles r on r.id=ur.role_id where ur.user_id=auth.uid() and r.is_super and r.is_active)
  or coalesce(
   (select (to_jsonb(u)->>('can_'||p_action))::bool from user_permissions u join menus m on m.id=u.menu_id where u.user_id=auth.uid() and m.menu_key=p_key and m.is_active),
   (select bool_or((to_jsonb(rp)->>('can_'||p_action))::bool) from role_permissions rp join user_roles ur on ur.role_id=rp.role_id join roles r on r.id=ur.role_id join menus m on m.id=rp.menu_id where ur.user_id=auth.uid() and m.menu_key=p_key and r.is_active and m.is_active),
   false)) $$;

create function my_menus() returns setof menus language sql stable security definer set search_path=public as $$
 with recursive t as (
  select * from menus where is_active and route is not null and has_perm(menu_key,'view')
  union select p.* from menus p join t on p.id=t.parent_id where p.is_active)
 select * from t order by sort_order $$;

create function save_permissions(p_user uuid, p_rows jsonb, p_ip text) returns void language plpgsql security definer set search_path=public as $$
declare m menus; a text; n bool; o bool; before jsonb; r jsonb;
begin
 if not has_perm('permissions','edit') or p_user=auth.uid() or exists(select 1 from user_roles ur join roles x on x.id=ur.role_id where ur.user_id=p_user and x.is_super)
 then raise exception 'Not allowed' using errcode='42501'; end if;
 select coalesce(jsonb_agg(to_jsonb(u)),'[]') into before from user_permissions u where user_id=p_user;
 for m in select * from menus loop
  r := coalesce(p_rows->(m.id::text),'{}');
  foreach a in array array['view','add','edit','delete','export','approve','print'] loop
   n := (r->>a)::bool;
   select (to_jsonb(u)->>('can_'||a))::bool into o from user_permissions u where user_id=p_user and menu_id=m.id;
   if n is distinct from o and not has_perm(m.menu_key,a) then raise exception 'You cannot change a permission you do not hold'; end if;
  end loop;
  insert into user_permissions(user_id,menu_id,can_view,can_add,can_edit,can_delete,can_export,can_approve,can_print)
  values(p_user,m.id,(r->>'view')::bool,(r->>'add')::bool,(r->>'edit')::bool,(r->>'delete')::bool,(r->>'export')::bool,(r->>'approve')::bool,(r->>'print')::bool)
  on conflict(user_id,menu_id) do update set can_view=excluded.can_view,can_add=excluded.can_add,can_edit=excluded.can_edit,can_delete=excluded.can_delete,can_export=excluded.can_export,can_approve=excluded.can_approve,can_print=excluded.can_print;
 end loop;
 insert into audit_logs(changed_by,user_id,old_value,new_value,ip) values(auth.uid(),p_user,before,p_rows,p_ip);
end $$;

create function punch(p_type text, p_lat float8, p_lng float8, p_ip text) returns void language plpgsql security definer set search_path=public as $$
declare e bigint; today date := (now() at time zone 'Asia/Kolkata')::date;
begin
 if not has_perm('punch','add') then raise exception 'Not allowed' using errcode='42501'; end if;
 select id into e from employees where user_id=auth.uid() and status='active' for update;
 if e is null then raise exception 'No active employee record'; end if;
 if p_type='in' then
  if exists(select 1 from attendance where employee_id=e and work_date=today) then raise exception 'Already punched in today'; end if;
  update attendance set missed_punch_out=true where employee_id=e and punch_out is null;
  insert into attendance(employee_id,work_date,punch_in,is_late,in_ip,in_lat,in_lng)
  select e,today,now(),date_trunc('minute',now() at time zone 'Asia/Kolkata')::time > office_start+make_interval(mins=>grace_minutes),p_ip,p_lat,p_lng from attendance_settings;
 elsif p_type='out' then
  update attendance set punch_out=now(), worked_minutes=floor(extract(epoch from now()-punch_in)/60), out_ip=p_ip,out_lat=p_lat,out_lng=p_lng
  where employee_id=e and work_date=today and punch_out is null;
  if not found then raise exception 'No active punch in'; end if;
 else raise exception 'Invalid punch type';
 end if;
end $$;

create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare n text := coalesce(new.raw_user_meta_data->>'full_name',new.email);
begin
 insert into profiles(id,full_name,email) values(new.id,n,new.email);
 insert into employees(user_id,full_name) values(new.id,n);
 insert into user_roles(user_id,role_id) select new.id,id from roles where role_name='Employee';
 return new;
end $$;
create trigger on_auth_user after insert on auth.users for each row execute function new_user();

do $$ declare t text; begin
 foreach t in array array['profiles','employees','menus','roles','user_roles','role_permissions','user_permissions','attendance_settings','attendance','audit_logs'] loop
  execute format('alter table %I enable row level security',t); end loop; end $$;
create policy p on profiles for select using(id=auth.uid() or has_perm('users','view'));
create policy p on employees for select using(user_id=auth.uid() or has_perm('users','view'));
create policy p on menus for select to authenticated using(true);
create policy p on roles for select to authenticated using(true);
create policy p on user_roles for select using(user_id=auth.uid() or has_perm('permissions','view'));
create policy p on role_permissions for select using(has_perm('permissions','view'));
create policy p on user_permissions for select using(user_id=auth.uid() or has_perm('permissions','view'));
create policy p on attendance_settings for select to authenticated using(true);
create policy p on attendance for select using(exists(select 1 from employees e where e.id=employee_id and e.user_id=auth.uid()) or has_perm('attendance','view'));
create policy p on audit_logs for select using(has_perm('permissions','view'));

insert into roles(role_name,is_super) values('Super Admin',true),('Admin',false),('Employee',false);
insert into menus(menu_name,menu_key,route,sort_order) values('Dashboard','punch','/dashboard',1),('User Management','um',null,2);
insert into menus(parent_id,menu_name,menu_key,route,sort_order) select id,'User List','users','/users',1 from menus where menu_key='um';
insert into menus(parent_id,menu_name,menu_key,sort_order) select id,'Menu Permissions','permissions',2 from menus where menu_key='um';
insert into role_permissions(role_id,menu_id,can_view,can_add) select r.id,m.id,true,true from roles r,menus m where r.role_name in('Employee','Admin') and m.menu_key='punch';
insert into attendance_settings default values;
