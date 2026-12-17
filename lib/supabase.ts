import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;

export async function db() {
  const jar = await cookies();
  return createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => { try { all.forEach(c => jar.set(c.name, c.value, c.options)); } catch {} },
    },
  });
}
export const admin = () => createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

export async function requireUser() {
  const s = await db();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  return { s, user };
}
export async function can(key: string, action = "view") {
  const s = await db();
  const { data } = await s.rpc("has_perm", { p_key: key, p_action: action });
  return data === true;
}
export async function requirePerm(key: string, action = "view") {
  const ctx = await requireUser();
  if (!(await can(key, action))) forbidden();
  return ctx;
}
export const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0] ?? null;
