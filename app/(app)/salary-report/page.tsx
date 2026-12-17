import { redirect } from "next/navigation";
import { CheckCircle2, FileBarChart2 } from "lucide-react";
import { admin, can, requirePerm } from "@/lib/supabase";
import ConfirmDelete from "../confirm-delete";
import PrintButton from "../monthly-report/print-button";

const fmtMoney = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

async function deletePayment(f: FormData) {
  "use server";
  await requirePerm("salary_report", "delete");
  const id = Number(f.get("id"));
  if (!id) return;
  await admin().from("salary_payments").delete().eq("id", id);
  redirect("/salary-report?msg=Salary entry deleted");
}

export default async function SalaryReportPage({
  searchParams,
}: {
  searchParams: Promise<{ emp?: string; month?: string; from?: string; to?: string; msg?: string }>;
}) {
  await requirePerm("salary_report");
  const sb = admin();
  const [canDelete, params] = await Promise.all([
    can("salary_report", "delete"),
    searchParams,
  ]);

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const filterMonth = params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : "";
  const filterEmpId = params.emp && params.emp !== "all" ? Number(params.emp) : null;
  const fromDate = params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from) ? params.from : "";
  const toDate = params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to) ? params.to : "";

  let payQuery = sb
    .from("salary_payments")
    .select("id,employee_id,paid_date,amount,note,employees(full_name,department)")
    .order("paid_date", { ascending: false })
    .order("id", { ascending: false });

  if (filterEmpId) payQuery = payQuery.eq("employee_id", filterEmpId);
  if (fromDate) payQuery = payQuery.gte("paid_date", fromDate);
  if (toDate) payQuery = payQuery.lte("paid_date", toDate);
  if (!fromDate && !toDate && filterMonth) {
    const [yr, mo] = filterMonth.split("-").map(Number);
    const lastDay = new Date(yr, mo, 0).getDate();
    payQuery = payQuery
      .gte("paid_date", `${filterMonth}-01`)
      .lte("paid_date", `${filterMonth}-${String(lastDay).padStart(2, "0")}`);
  }

  const [{ data: employees }, { data: payments, error: payErr }, { data: settings }] =
    await Promise.all([
      sb
        .from("employees")
        .select("id,full_name,department")
        .is("user_id", null)
        .eq("status", "active")
        .order("full_name"),
      payQuery,
      sb.from("attendance_settings").select("company_name").eq("id", 1).maybeSingle(),
    ]);

  const empList = employees ?? [];
  const rows = payments ?? [];
  const totalPaid = rows.reduce((acc, r) => acc + Number(r.amount ?? 0), 0);
  const companyName = settings?.company_name ?? "Krishna Texstyle";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
        <div>
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            {companyName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Salary Report
          </h1>
          <p className="text-sm text-slate-500">
            Filter salary payments by Employee, Month, or Date Range and print report
          </p>
        </div>
        <PrintButton />
      </div>

      {params.msg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-800 print:hidden"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{params.msg}</span>
        </div>
      )}

      {payErr && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 print:hidden">
          Database setup needed: run <code>supabase/migrations/008_salary_payments.sql</code> in Supabase SQL Editor.
        </div>
      )}

      {/* Report Filters */}
      <form
        method="GET"
        className="card grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 print:hidden"
      >
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">Employee Name</label>
          <select name="emp" defaultValue={params.emp ?? "all"} className="input">
            <option value="all">All Employees</option>
            {empList.map((e) => (
              <option key={e.id} value={e.id}>
                {e.full_name} — {e.department}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">Month</label>
          <input type="month" name="month" defaultValue={filterMonth} className="input" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">From Date</label>
          <input type="date" name="from" defaultValue={fromDate} className="input" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">To Date</label>
          <input type="date" name="to" defaultValue={toDate} className="input" />
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn btn-primary flex-1">
            <FileBarChart2 className="h-4 w-4" />
            Apply
          </button>
          <a href="/salary-report" className="btn btn-secondary px-3">
            Reset
          </a>
        </div>
      </form>

      {/* Print-Only Header */}
      <div className="hidden border-b-2 border-slate-800 pb-3 print:block">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{companyName}</h1>
            <p className="text-sm font-semibold text-slate-700">Salary Payment Report</p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p>
              Total Paid: <span className="font-bold">{fmtMoney(totalPaid)}</span>
            </p>
            <p>Printed on: {today}</p>
          </div>
        </div>
      </div>

      {/* Salary Report Table */}
      <div className="card overflow-hidden p-0 print:rounded-none print:border print:border-slate-300 print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Salary Report ({rows.length} entries)</h2>
            <p className="text-xs text-slate-500">All recorded salary payments</p>
          </div>
          <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-sm font-bold text-emerald-700">
            Total Paid: {fmtMoney(totalPaid)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">Date Given</th>
                <th className="px-5 py-3">Employee Name</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3 text-right">Amount</th>
                <th className="px-5 py-3">Note</th>
                {canDelete && <th className="px-5 py-3 text-right print:hidden">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                    No salary payments recorded yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const empInfo = r.employees as { full_name?: string; department?: string } | null;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium whitespace-nowrap">{r.paid_date}</td>
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        {empInfo?.full_name ?? `EMP-${r.employee_id}`}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{empInfo?.department ?? "—"}</td>
                      <td className="px-5 py-3 text-right font-bold text-emerald-600">
                        {fmtMoney(Number(r.amount))}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{r.note || "—"}</td>
                      {canDelete && (
                        <td className="px-5 py-3 text-right whitespace-nowrap print:hidden">
                          <ConfirmDelete
                            action={deletePayment}
                            itemId={r.id}
                            itemName={`Salary ${fmtMoney(Number(r.amount))} (${empInfo?.full_name ?? ""})`}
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
    </div>
  );
}
