import { redirect } from "next/navigation";
import { Building2, CheckCircle2, Plus, Save, Settings as SettingsIcon } from "lucide-react";
import { admin, can, requirePerm } from "@/lib/supabase";
import ConfirmDelete from "../confirm-delete";

async function saveSettings(f: FormData) {
  "use server";
  await requirePerm("settings", "edit");

  const company_name = String(f.get("company_name") ?? "Your Company Name Pvt. Ltd.").trim();
  const office_start = String(f.get("office_start") ?? "09:30");
  const grace_minutes = Number(f.get("grace_minutes") ?? 10);
  const default_working_hours = Number(f.get("default_working_hours") ?? 8);
  const half_day_value = Number(f.get("half_day_value") ?? 0.5);

  const { error } = await admin()
    .from("attendance_settings")
    .update({
      company_name,
      office_start,
      grace_minutes,
      default_working_hours,
      half_day_value,
    })
    .eq("id", 1);

  redirect("/settings?msg=" + encodeURIComponent(error?.message ?? "Settings saved"));
}

async function addDepartment(f: FormData) {
  "use server";
  await requirePerm("settings", "edit");
  const name = String(f.get("name") ?? "").trim();
  if (!name) redirect("/settings?msg=Department name is required");

  const { error } = await admin()
    .from("departments")
    .insert({ name, is_active: true });

  redirect("/settings?msg=" + encodeURIComponent(error?.message ?? `Department "${name}" added`));
}

async function toggleDepartment(f: FormData) {
  "use server";
  await requirePerm("settings", "edit");
  const id = Number(f.get("id"));
  const nextActive = String(f.get("next_active")) === "true";
  if (!id) return;

  await admin().from("departments").update({ is_active: nextActive }).eq("id", id);
  redirect("/settings?msg=" + encodeURIComponent(nextActive ? "Department activated" : "Department inactivated"));
}

async function deleteDepartment(f: FormData) {
  "use server";
  await requirePerm("settings", "edit");
  const id = Number(f.get("id"));
  if (!id) return;

  await admin().from("departments").delete().eq("id", id);
  redirect("/settings?msg=" + encodeURIComponent("Department deleted"));
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { s } = await requirePerm("settings");
  const [canEdit, { data: settings }, { data: depts, error: deptErr }] = await Promise.all([
    can("settings", "edit"),
    s.from("attendance_settings").select("*").eq("id", 1).maybeSingle(),
    s.from("departments").select("id,name,is_active").order("name"),
  ]);
  const { msg } = await searchParams;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          System Settings & Department Master
        </h1>
        <p className="text-sm text-slate-500">
          Configure company rules, shift timing, and manage departments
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Company & Attendance Rules */}
        <form action={saveSettings} className="card space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <SettingsIcon className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold">Attendance & Company Rules</h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600">Company Name</label>
            <input
              name="company_name"
              defaultValue={settings?.company_name ?? "Your Company Name Pvt. Ltd."}
              className="input"
              disabled={!canEdit}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Office Start Time</label>
              <input
                type="time"
                name="office_start"
                defaultValue={(settings?.office_start ?? "09:30").slice(0, 5)}
                className="input"
                disabled={!canEdit}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Late Grace Period (minutes)</label>
              <input
                type="number"
                name="grace_minutes"
                defaultValue={settings?.grace_minutes ?? 10}
                className="input"
                disabled={!canEdit}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Default Working Hours / Day</label>
              <input
                type="number"
                step="0.5"
                name="default_working_hours"
                defaultValue={settings?.default_working_hours ?? 8}
                className="input"
                disabled={!canEdit}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600">Half Day Value (e.g. 0.5)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="1"
                name="half_day_value"
                defaultValue={settings?.half_day_value ?? 0.5}
                className="input"
                disabled={!canEdit}
                required
              />
            </div>
          </div>

          {canEdit && (
            <div className="flex justify-end pt-2">
              <button type="submit" className="btn btn-primary">
                <Save className="h-4 w-4" />
                Save Settings
              </button>
            </div>
          )}
        </form>

        {/* Department Master */}
        <div className="card space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold">Department Master</h2>
          </div>

          {deptErr ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Run <code>supabase/migrations/006_departments.sql</code> in Supabase SQL Editor to enable Department Master.
            </div>
          ) : (
            <>
              {canEdit && (
                <form action={addDepartment} className="flex gap-2">
                  <input
                    name="name"
                    placeholder="New department name (e.g. Marketing)"
                    className="input flex-1"
                    required
                  />
                  <button type="submit" className="btn btn-primary shrink-0">
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                </form>
              )}

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Department</th>
                      <th className="px-4 py-2.5">Status</th>
                      {canEdit && <th className="px-4 py-2.5 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(depts ?? []).map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-medium text-slate-800">{d.name}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              d.is_active
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {d.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        {canEdit && (
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <form action={toggleDepartment}>
                                <input type="hidden" name="id" value={d.id} />
                                <input type="hidden" name="next_active" value={d.is_active ? "false" : "true"} />
                                <button type="submit" className="btn btn-secondary px-2.5 py-1 text-xs">
                                  {d.is_active ? "Inactivate" : "Activate"}
                                </button>
                              </form>
                              <ConfirmDelete
                                action={deleteDepartment}
                                itemId={d.id}
                                itemName={`Department "${d.name}"`}
                              />
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
