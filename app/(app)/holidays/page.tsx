import { redirect } from "next/navigation";
import { CheckCircle2, Palmtree, Plus } from "lucide-react";
import { admin, can, requirePerm } from "@/lib/supabase";
import ConfirmDelete from "../confirm-delete";

async function addHoliday(f: FormData) {
  "use server";
  await requirePerm("holidays", "add");
  const holiday_date = String(f.get("holiday_date") ?? "");
  const name = String(f.get("name") ?? "").trim();
  if (!holiday_date || !name) redirect("/holidays?msg=Date and name are required");

  const { error } = await admin()
    .from("holidays")
    .upsert({ holiday_date, name }, { onConflict: "holiday_date" });
  redirect("/holidays?msg=" + encodeURIComponent(error?.message ?? "Holiday saved"));
}

async function deleteHoliday(f: FormData) {
  "use server";
  await requirePerm("holidays", "delete");
  const id = Number(f.get("id"));
  if (!id) return;
  await admin().from("holidays").delete().eq("id", id);
  redirect("/holidays?msg=Holiday removed");
}

export default async function HolidaysPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { s } = await requirePerm("holidays");
  const [canAdd, canDelete, { data: holidays }] = await Promise.all([
    can("holidays", "add"),
    can("holidays", "delete"),
    s.from("holidays").select("id,holiday_date,name").order("holiday_date"),
  ]);
  const { msg } = await searchParams;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Company Holidays
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Holidays are automatically excluded from monthly working days
        </p>
      </div>

      {msg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-800 dark:border-indigo-900/50 dark:bg-indigo-950/50 dark:text-indigo-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {canAdd && (
        <form action={addHoliday} className="card flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="sm:w-48">
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Holiday Date
            </label>
            <input type="date" name="holiday_date" className="input" required />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Holiday Name
            </label>
            <input type="text" name="name" placeholder="e.g., Republic Day" className="input" required />
          </div>
          <button type="submit" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Add Holiday
          </button>
        </form>
      )}

      <div className="card overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <Palmtree className="h-4 w-4 text-purple-600" />
          <h2 className="text-base font-semibold">Holiday List ({holidays?.length ?? 0})</h2>
        </div>

        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:bg-slate-950/60">
            <tr>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Day</th>
              <th className="px-5 py-3">Holiday Name</th>
              {canDelete && <th className="px-5 py-3 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {(holidays ?? []).length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                  No holidays added yet.
                </td>
              </tr>
            ) : (
              (holidays ?? []).map((h) => {
                const [y, m, d] = h.holiday_date.split("-").map(Number);
                const dayName = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
                  weekday: "long",
                  timeZone: "UTC",
                });
                return (
                  <tr key={h.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium">{h.holiday_date}</td>
                    <td className="px-5 py-3 text-slate-500">{dayName}</td>
                    <td className="px-5 py-3 font-medium text-purple-700 dark:text-purple-300">{h.name}</td>
                    {canDelete && (
                      <td className="px-5 py-3 text-right">
                        <ConfirmDelete
                          action={deleteHoliday}
                          itemId={h.id}
                          itemName={`Holiday "${h.name}" (${h.holiday_date})`}
                          label="Delete"
                          buttonClassName="btn btn-secondary px-2.5 py-1 text-xs text-rose-600"
                        />
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
