# Employee management and attendance (core build)

## Setup
1. Create a Supabase project (the PostgreSQL database comes with it).
2. SQL Editor: run `supabase/migrations/001_init.sql` on the empty project. It creates tables, functions and RLS.
3. Authentication settings: turn OFF public sign-ups.
4. Copy `.env.example` to `.env.local` and fill in the keys. Never expose the service role key.
5. `npm install && npm run dev`
6. First Super Admin: Authentication > Users > Add user (auto-confirm), then run:
   insert into user_roles(user_id,role_id) select p.id,r.id from profiles p, roles r where p.email='YOU@EXAMPLE.COM' and r.role_name='Super Admin';
7. Deploy: push to GitHub, import in Vercel, add the three variables, deploy.

## Permission order
Super Admin > user override (allow/deny) > role grants > denied.

## Notes
IP and GPS values are informational; a direct API caller can fake them. Timestamps come from the database.

## Manual tests
Punch in twice (second is refused); give a user Deny on Dashboard view (menu disappears, /dashboard is 403); open /users as an employee (403).
