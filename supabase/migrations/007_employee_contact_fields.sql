-- Add Mobile Number, Address, and Gender to employees
alter table employees add column if not exists mobile_number text;
alter table employees add column if not exists address text;
alter table employees add column if not exists gender text default 'Male' check (gender in ('Male', 'Female'));
