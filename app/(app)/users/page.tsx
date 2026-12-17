import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ChevronRight, UserPlus, Users as UsersIcon } from "lucide-react";
import { z } from "zod";
import { admin, can, requirePerm } from "@/lib/supabase";

async function create(f: FormData) {
  "use server";
  await requirePerm("users", "add");
  const v = z
    .object({
      full_name: z.string().min(2),
      mobile: z.string().regex(/^\d{10,15}$/, "Enter a valid 10-digit mobile number"),
      password: z.string().min(8),
    })
    .safeParse({
      full_name: f.get("full_name"),
      mobile: String(f.get("mobile") ?? "").replace(/\D/g, ""),
      password: f.get("password"),
    });
  if (!v.success) redirect("/users?msg=Check name, 10-digit mobile number, and password (8+ chars)");

  const syntheticEmail = `${v.data.mobile}@mobile.ems.local`;
  const sb = admin();
  const { data: created, error } = await sb.auth.admin.createUser({
    email: syntheticEmail,
    password: v.data.password,
    email_confirm: true,
    user_metadata: { full_name: v.data.full_name, mobile: v.data.mobile },
  });

  if (error || !created.user) {
    redirect("/users?msg=" + encodeURIComponent(error?.message ?? "Failed to create user"));
  }

  // Store portal_password (only if column exists) and selected menu permissions
  await sb.from("profiles").update({ portal_password: v.data.password }).eq("id", created.user.id);

  const selectedIds = new Set(f.getAll("menus").map((x) => Number(x)));
  const { data: allMenus } = await sb
    .from("menus")
    .select("id")
    .eq("is_active", true)
    .not("route", "is", null);

  if (allMenus && allMenus.length > 0) {
    const rows = allMenus.map((m) => {
      const allowed = selectedIds.has(m.id);
      return {
        user_id: created.user.id,
        menu_id: m.id,
        can_view: allowed,
        can_add: allowed,
        can_edit: allowed,
        can_delete: allowed,
        can_export: allowed,
      };
    });
    await sb.from("user_permissions").upsert(rows, { onConflict: "user_id,menu_id" });
  }

  redirect("/users?msg=" + encodeURIComponent("User created with selected menus"));
}

export default async function Users({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { s } = await requirePerm("users");
  const sb = admin();
  const [{ data }, { data: superRoles }, { data: menus }, canAdd] = await Promise.all([
    sb.from("profiles").select("id,full_name,email,is_active,portal_password").order("full_name"),
    sb.from("user_roles").select("user_id,roles!inner(is_super)").eq("roles.is_super", true),
    s
      .from("menus")
      .select("id,menu_name,menu_key,route")
      .eq("is_active", true)
      .not("route", "is", null)
      .order("sort_order"),
    can("users", "add"),
  ]);
  const superSet = new Set((superRoles ?? []).map((r) => r.user_id));
  const { msg } = await searchParams;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Users & Employees
        </h1>
        <p className="text-sm text-slate-500">
          Create employee accounts, pick which menus they can see, and manage permissions
        </p>
      </div>

      {msg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {canAdd && (
        <form action={create} className="card space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold">Add New User</h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input name="full_name" placeholder="Full name" className="input" required />
            <input
              name="mobile"
              type="tel"
              placeholder="Mobile number (e.g. 9876543210)"
              className="input"
              required
            />
            <input
              name="password"
              type="password"
              placeholder="Password (8+ chars)"
              minLength={8}
              className="input"
              required
            />
          </div>

          {menus && menus.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-600">
                Select Menus to Show When This User Logs In:
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {menus.map((m) => (
                  <label
                    key={m.id}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <input
                      type="checkbox"
                      name="menus"
                      value={m.id}
                      defaultChecked={m.menu_key === "punch"}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="truncate">{m.menu_name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary">
              <UserPlus className="h-4 w-4" />
              Create user
            </button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <UsersIcon className="h-4 w-4 text-slate-500" />
            <h2 className="text-base font-semibold">All Users ({data?.length ?? 0})</h2>
          </div>
        </div>
        <ul className="divide-y divide-slate-200">
          {data?.map((u) => (
            <li key={u.id}>
              <Link
                href={`/users/${u.id}`}
                className="flex items-center justify-between px-5 py-3.5 transition hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                    {u.full_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">{u.full_name}</p>
                    <p className="text-xs text-slate-500">
                      {(u.email ?? "").replace("@mobile.ems.local", "")}
                      {!superSet.has(u.id) && (u as { portal_password?: string | null }).portal_password && (
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                          Pass: {(u as { portal_password?: string | null }).portal_password}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      u.is_active
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {u.is_active ? "Active" : "Inactive"}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
