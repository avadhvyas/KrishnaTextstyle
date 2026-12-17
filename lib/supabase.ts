import "server-only";
import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;

export const db = cache(async () => {
  const jar = await cookies();
  return createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => {
        try {
          all.forEach((c) => jar.set(c.name, c.value, c.options));
        } catch {}
      },
    },
  });
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let adminClient: ReturnType<typeof createClient<any>> | null = null;
export const admin = () => {
  if (!adminClient) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    adminClient = createClient<any>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
  }
  return adminClient;
};

const getAuthUser = cache(async () => {
  const s = await db();
  const {
    data: { user },
  } = await s.auth.getUser();
  return { s, user };
});

export async function requireUser() {
  const { s, user } = await getAuthUser();
  if (!user) redirect("/login");
  return { s, user };
}

export const can = cache(async (key: string, action = "view") => {
  const s = await db();
  const { data } = await s.rpc("has_perm", { p_key: key, p_action: action });
  return data === true;
});

export async function requirePerm(key: string, action = "view") {
  const [ctx, allowed] = await Promise.all([requireUser(), can(key, action)]);
  if (!allowed) forbidden();
  return ctx;
}

export const clientIp = async () =>
  (await headers()).get("x-forwarded-for")?.split(",")[0] ?? null;
