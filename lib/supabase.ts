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

type PermRow = {
  menu_key: string;
  can_view: boolean | null;
  can_add: boolean | null;
  can_edit: boolean | null;
  can_delete: boolean | null;
  can_export: boolean | null;
  can_approve: boolean | null;
  can_print: boolean | null;
};

const getPermContext = cache(async () => {
  const { user } = await requireUser();
  const sb = admin();

  const [{ data: profile }, { data: roles }, { data: userPerms }, { data: menus }] =
    await Promise.all([
      sb.from("profiles").select("is_active").eq("id", user.id).maybeSingle(),
      sb.from("user_roles").select("role_id,roles!inner(is_super,is_active)").eq("user_id", user.id),
      sb.from("user_permissions").select("menu_id,can_view,can_add,can_edit,can_delete,can_export,can_approve,can_print").eq("user_id", user.id),
      sb.from("menus").select("id,menu_key").eq("is_active", true),
    ]);

  const isActive = profile?.is_active === true;
  const activeRoleIds: number[] = [];
  let isSuper = false;
  for (const ur of roles ?? []) {
    const r = ur.roles as { is_super?: boolean; is_active?: boolean } | null;
    if (r?.is_active) {
      activeRoleIds.push(ur.role_id);
      if (r.is_super) isSuper = true;
    }
  }

  let rolePerms: any[] = [];
  if (!isSuper && activeRoleIds.length > 0) {
    const { data } = await sb
      .from("role_permissions")
      .select("menu_id,can_view,can_add,can_edit,can_delete,can_export,can_approve,can_print")
      .in("role_id", activeRoleIds);
    rolePerms = data ?? [];
  }

  const menuKeyById = new Map<number, string>();
  for (const m of menus ?? []) menuKeyById.set(m.id, m.menu_key);

  const userByKey = new Map<string, PermRow>();
  for (const up of userPerms ?? []) {
    const k = menuKeyById.get(up.menu_id);
    if (k) userByKey.set(k, { ...up, menu_key: k });
  }

  const roleByKey = new Map<string, PermRow[]>();
  for (const rp of rolePerms) {
    const k = menuKeyById.get(rp.menu_id);
    if (k) {
      const arr = roleByKey.get(k) ?? [];
      arr.push({ ...rp, menu_key: k });
      roleByKey.set(k, arr);
    }
  }

  return { isActive, isSuper, userByKey, roleByKey };
});

export const can = cache(async (key: string, action = "view") => {
  const ctx = await getPermContext();
  if (!ctx.isActive) return false;
  if (ctx.isSuper) return true;

  const col = `can_${action}` as keyof PermRow;
  const up = ctx.userByKey.get(key);
  if (up && up[col] !== null && up[col] !== undefined) {
    return up[col] === true;
  }

  const rps = ctx.roleByKey.get(key) ?? [];
  return rps.some((rp) => rp[col] === true);
});

export async function requirePerm(key: string, action = "view") {
  const [ctx, allowed] = await Promise.all([requireUser(), can(key, action)]);
  if (!allowed) forbidden();
  return ctx;
}

export const clientIp = async () =>
  (await headers()).get("x-forwarded-for")?.split(",")[0] ?? null;
