import { FileBarChart2 } from "lucide-react";
import { admin, requirePerm } from "@/lib/supabase";
import { computeMonthlySummary, getMonthDates } from "@/lib/attendance";

export default async function MonthlySummaryPage({
  searchParams,
}: {
  searchParams: Promise<{ emp?: string; month?: string }>;
}) {
  await requirePerm("monthly_summary");
  const sb = admin();
  const params = await searchParams;

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const selectedMonth =
    params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : today.slice(0, 7);
  const [yr, mo] = selectedMonth.split("-").map(Number);
  const dates = getMonthDates(yr, mo);

  const { data: employees } = await sb
    .from("employees")
    .select("id,full_name,department,designation,weekly_off,status")
    .is("user_id", null)
    .order("full_name");

  const empList = employees ?? [];
  const selectedEmp = empList.find((e) => String(e.id) === params.emp) ?? empList[0] ?? null;

  const [{ data: records }, { data: holidays }, { data: settings }] = await Promise.all([
    selectedEmp
      ? sb
          .from("attendance")
          .select("*")
          .eq("employee_id", selectedEmp.id)
          .gte("work_date", dates[0])
          .lte("work_date", dates[dates.length - 1])
      : Promise.resolve({ data: [] }),
    sb.from("holidays").select("holiday_date").gte("holiday_date", dates[0]).lte("holiday_date", dates[dates.length - 1]),
    sb.from("attendance_settings").select("company_name,half_day_value").eq("id", 1).maybeSingle(),
  ]);

  const holidaySet = new Set((holidays ?? []).map((h) => h.holiday_date));
  const recMap = new Map((records ?? []).map((r) => [r.work_date, r]));
  const halfDayVal = Number(settings?.half_day_value ?? 0.5);

  const sum = selectedEmp
    ? computeMonthlySummary({
        dates,
        weeklyOff: selectedEmp.weekly_off ?? "None",
        holidayDates: holidaySet,
        recordsByDate: recMap,
        monthlySalary: 0,
        halfDayValue: halfDayVal,
      })
    : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
          {settings?.company_name ?? "Krishna Texstyle"}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Monthly Attendance Summary
        </h1>
        <p className="text-sm text-slate-500">
          Pick Month and Employee to view full monthly attendance breakdown
        </p>
      </div>

      <form method="GET" className="card flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Employee
          </label>
          <select name="emp" defaultValue={selectedEmp?.id ?? ""} className="input">
            {empList.map((e) => (
              <option key={e.id} value={e.id}>
                {e.full_name} — {e.department}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:w-48">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Month
          </label>
          <input type="month" name="month" defaultValue={selectedMonth} className="input" />
        </div>
        <button type="submit" className="btn btn-primary">
          <FileBarChart2 className="h-4 w-4" />
          Generate Summary
        </button>
      </form>

      {selectedEmp && sum && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold">Attendance Summary</h2>
              <p className="text-xs text-slate-500">
                {selectedEmp.full_name} · {selectedEmp.department} · {selectedEmp.designation} · Off: {selectedEmp.weekly_off}
              </p>
            </div>
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-sm font-bold text-indigo-700">
              {sum.attendancePct.toFixed(1)}%
            </span>
          </div>

          <dl className="grid grid-cols-1 gap-x-8 divide-y divide-slate-100 text-sm sm:grid-cols-2">
            <div className="flex justify-between py-2.5"><dt className="text-slate-500">Total Calendar Days</dt><dd className="font-semibold">{sum.calendarDays}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-slate-500">Total Working Days</dt><dd className="font-semibold">{sum.workingDays}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-emerald-600">Present Days (P)</dt><dd className="font-semibold text-emerald-600">{sum.P}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-rose-600">Absent Days (A)</dt><dd className="font-semibold text-rose-600">{sum.A}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-amber-600">Half Days (HD)</dt><dd className="font-semibold text-amber-600">{sum.HD}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-sky-600">Paid Leave (PL)</dt><dd className="font-semibold text-sky-600">{sum.PL}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-orange-600">Unpaid Leave (UL)</dt><dd className="font-semibold text-orange-600">{sum.UL}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-purple-600">Company Holidays (H)</dt><dd className="font-semibold text-purple-600">{sum.holidayDays}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-slate-500">Weekly Off (WO)</dt><dd className="font-semibold">{sum.weeklyOffDays}</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-slate-500">Total Late Minutes</dt><dd className="font-semibold">{sum.lateMinutes} mins</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-slate-500">Total Overtime</dt><dd className="font-semibold">{Math.floor(sum.overtimeMinutes / 60)}h {sum.overtimeMinutes % 60}m</dd></div>
            <div className="flex justify-between py-2.5"><dt className="text-slate-500">Working Days NOT Marked</dt><dd className="font-semibold text-amber-600">{sum.unmarkedWorkingDays}</dd></div>
          </dl>
        </div>
      )}
    </div>
  );
}
