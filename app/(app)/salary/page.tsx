import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, FileBarChart2, Plus, Wallet } from "lucide-react";
import { z } from "zod";
import { admin, can, requirePerm } from "@/lib/supabase";

async function addPayment(f: FormData) {
  "use server";
  await requirePerm("salary", "add");

  const v = z
    .object({
      employee_id: z.coerce.number().int().positive(),
      paid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      amount: z.coerce.number().min(0),
      note: z.string().max(200).optional(),
    })
    .safeParse({
      employee_id: f.get("employee_id"),
      paid_date: f.get("paid_date"),
      amount: f.get("amount"),
      note: f.get("note") || undefined,
    });

  if (!v.success) {
    redirect("/salary?msg=" + encodeURIComponent("Please enter valid employee, date, and amount"));
  }

  const { error } = await admin().from("salary_payments").insert({
    employee_id: v.data.employee_id,
    paid_date: v.data.paid_date,
    amount: v.data.amount,
    note: v.data.note?.trim() || null,
  });

  redirect("/salary?msg=" + encodeURIComponent(error?.message ?? "Salary payment saved"));
}

export default async function SalaryPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  await requirePerm("salary");
  const sb = admin();
  const [canAdd, canViewReport, params] = await Promise.all([
    can("salary", "add"),
    can("salary_report", "view"),
    searchParams,
  ]);

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  const [{ data: employees }, { data: settings }] = await Promise.all([
    sb
      .from("employees")
      .select("id,full_name,department")
      .is("user_id", null)
      .eq("status", "active")
      .order("full_name"),
    sb.from("attendance_settings").select("company_name").eq("id", 1).maybeSingle(),
  ]);

  const empList = employees ?? [];
  const companyName = settings?.company_name ?? "Krishna Texstyle";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            {companyName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Salary Entry
          </h1>
          <p className="text-sm text-slate-500">
            Enter employee salary payment date and amount
          </p>
        </div>

        {canViewReport && (
          <Link href="/salary-report" className="btn btn-secondary">
            <FileBarChart2 className="h-4 w-4" />
            View Salary Report
          </Link>
        )}
      </div>

      {params.msg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{params.msg}</span>
        </div>
      )}

      {canAdd ? (
        <form action={addPayment} className="card space-y-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold">Add Salary Payment</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Employee Name</label>
              <select name="employee_id" className="input" required>
                {empList.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name} — {e.department}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Salary Given Date</label>
              <input type="date" name="paid_date" defaultValue={today} className="input" required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Amount (₹)</label>
              <input type="number" step="0.01" min="0" name="amount" placeholder="e.g. 15000" className="input" required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Note (Optional)</label>
              <input type="text" name="note" placeholder="e.g. Cash / UPI / Dec Salary" className="input" />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button type="submit" className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Save Salary
            </button>
          </div>
        </form>
      ) : (
        <div className="card text-sm text-slate-500">
          You do not have permission to add salary entries.
        </div>
      )}
    </div>
  );
}
