-- Separate Employees (Employee Master) from Login Users (User List)
alter table employees alter column user_id drop not null;

-- Update new_user() trigger so creating a login user does NOT create an employee row
create or replace function new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare n text := coalesce(new.raw_user_meta_data->>'full_name',new.email);
begin
 insert into profiles(id,full_name,email) values(new.id,n,new.email);
 insert into user_roles(user_id,role_id) select new.id,id from roles where role_name='Employee';
 return new;
end $$;
