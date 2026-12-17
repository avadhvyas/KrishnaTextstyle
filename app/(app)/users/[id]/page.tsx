import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, Save, UserCheck, UserX } from "lucide-react";
import { z } from "zod";
import { admin, requirePerm } from "@/lib/supabase";
import ConfirmDelete from "../../confirm-delete";

async function updateUser(id: string, f: FormData) {
  "use server";
  z.uuid().parse(id);
  const { user } = await requirePerm("users", "edit");

  const full_name = String(f.get("full_name") ?? "").trim();
  const is_active = String(f.get("is_active")) === "true";
  const new_password = String(f.get("new_password") ?? "").trim();
  if (full_name.length < 2) {
    redirect(`/users/${id}?msg=` + encodeURIComponent("Name must be at least 2 characters"));
  }
  if (new_password && new_password.length < 8) {
    redirect(`/users/${id}?msg=` + encodeURIComponent("Password must be at least 8 characters"));
  }

  const sb = admin();
  const profileUpdate: { full_name: string; is_active: boolean; portal_password?: string } = {
    full_name,
    is_active,
  };

  if (new_password && id !== user.id) {
    const { error: pwErr } = await sb.auth.admin.updateUserById(id, { password: new_password });
    if (pwErr) {
      redirect(`/users/${id}?msg=` + encodeURIComponent(pwErr.message));
    }
    profileUpdate.portal_password = new_password;
  }

  await Promise.all([
    sb.from("profiles").update(profileUpdate).eq("id", id),
    sb
      .from("employees")
      .update({ full_name, status: is_active ? "active" : "inactive" })
      .eq("user_id", id),
  ]);

  // Update menu visibility checkboxes (skip for self to avoid locking out current admin)
  if (id !== user.id) {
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
          user_id: id,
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
  }

  redirect(`/users/${id}?msg=` + encodeURIComponent("User updated"));
}

async function deleteUser(id: string) {
  "use server";
  z.uuid().parse(id);
  const { user } = await requirePerm("users", "delete");
  if (id === user.id) {
    redirect(`/users/${id}?msg=` + encodeURIComponent("You cannot delete your own account"));
  }

  const sb = admin();
  const { data: emp } = await sb.from("employees").select("id").eq("user_id", id).maybeSingle();
  if (emp) {
    await sb.from("attendance").delete().eq("employee_id", emp.id);
    await sb.from("employees").delete().eq("id", emp.id);
  }
  await sb.from("user_permissions").delete().eq("user_id", id);
  await sb.from("user_roles").delete().eq("user_id", id);
  const { error } = await sb.auth.admin.deleteUser(id);

  if (error) {
    redirect(`/users/${id}?msg=` + encodeURIComponent(error.message));
  }
  redirect("/users?msg=" + encodeURIComponent("User deleted"));
}

export default async function EditUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const { id } = await params;
  z.uuid().parse(id);
  const { s, user } = await requirePerm("users");

  const sb = admin();
  const [{ data: profile }, { data: superRole }, { data: menus }, { data: userPerms }] = await Promise.all([
    sb.from("profiles").select("id,full_name,email,is_active,portal_password").eq("id", id).single(),
    sb.from("user_roles").select("id,roles!inner(is_super)").eq("user_id", id).eq("roles.is_super", true).maybeSingle(),
    s
      .from("menus")
      .select("id,menu_name,menu_key,route")
      .eq("is_active", true)
      .not("route", "is", null)
      .order("sort_order"),
    s.from("user_permissions").select("menu_id,can_view").eq("user_id", id),
  ]);

  if (!profile) redirect("/users");
  const { msg } = await searchParams;
  const isSelf = id === user.id;
  const isSuper = Boolean(superRole);

  const permMap = new Map((userPerms ?? []).map((p) => [p.menu_id, p.can_view]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/users" className="btn btn-secondary px-3 py-2">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Edit User — {profile.full_name}
            </h1>
            <p className="text-sm text-slate-500">{(profile.email ?? "").replace("@mobile.ems.local", "")}</p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            profile.is_active
              ? "bg-emerald-100 text-emerald-700"
              : "bg-rose-100 text-rose-700"
          }`}
        >
          {profile.is_active ? <UserCheck className="h-3.5 w-3.5" /> : <UserX className="h-3.5 w-3.5" />}
          {profile.is_active ? "Active" : "Inactive"}
        </span>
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

      <form action={updateUser.bind(null, id)} className="card space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600">Full Name</label>
            <input name="full_name" defaultValue={profile.full_name} className="input" required />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600">Account Status</label>
            <select
              name="is_active"
              defaultValue={profile.is_active ? "true" : "false"}
              className="input"
              disabled={isSelf}
            >
              <option value="true">Active (Can login)</option>
              <option value="false">Inactive (Blocked)</option>
            </select>
          </div>

          {!isSuper && !isSelf && (
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">
                User Password{" "}
                {(profile as { portal_password?: string | null }).portal_password && (
                  <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-800">
                    Current: {(profile as { portal_password?: string | null }).portal_password}
                  </span>
                )}
              </label>
              <input
                name="new_password"
                type="text"
                placeholder="Enter new password (8+ chars) to change, or leave blank"
                minLength={8}
                className="input"
              />
            </div>
          )}
        </div>

        {!isSelf && menus && menus.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-600">
              Menus Visible to This User:
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {menus.map((m) => {
                const checked = permMap.has(m.id)
                  ? permMap.get(m.id) === true
                  : m.menu_key === "punch";
                return (
                  <label
                    key={m.id}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <input
                      type="checkbox"
                      name="menus"
                      value={m.id}
                      defaultChecked={checked}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="truncate">{m.menu_name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button type="submit" className="btn btn-primary">
            <Save className="h-4 w-4" />
            Save Changes
          </button>
        </div>
      </form>

      {!isSelf && (
        <div className="card flex flex-col justify-between gap-3 border-rose-200 bg-rose-50/40 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-rose-800">Delete User</h2>
            <p className="text-xs text-rose-600">
              Permanently removes this user account and their attendance records.
            </p>
          </div>
          <ConfirmDelete
            action={deleteUser.bind(null, id)}
            itemName={`User "${profile.full_name}" (${profile.email})`}
            label="Delete User"
            buttonClassName="btn bg-rose-600 text-white hover:bg-rose-700"
          />
        </div>
      )}
    </div>
  );
}
