import { CalendarDays } from "lucide-react";
import { admin, requirePerm } from "@/lib/supabase";
import { getMonthDates, isWeeklyOffDay, STATUS_META, type AttStatus } from "@/lib/attendance";
import PrintButton from "./print-button";

const fmtTime = (v?: string | null) =>
  v ? new Date(v).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", timeStyle: "short" }) : "—";

export default async function MonthlyReportPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; emp?: string; from?: string; to?: string }>;
}) {
  await requirePerm("monthly_report");
  const sb = admin();
  const params = await searchParams;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const selectedMonth =
    params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : today.slice(0, 7);

  const [yr, mo] = selectedMonth.split("-").map(Number);
  const allMonthDates = getMonthDates(yr, mo);

  const fromDate =
    params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from) ? params.from : allMonthDates[0];
  const toDate =
    params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to)
      ? params.to
      : allMonthDates[allMonthDates.length - 1];

  // Build date list for either custom date range or selected month
  const dates: string[] = [];
  if (params.from || params.to) {
    const start = new Date(fromDate + "T00:00:00Z");
    const end = new Date(toDate + "T00:00:00Z");
    for (let d = new Date(start); d <= end && dates.length < 62; d.setUTCDate(d.getUTCDate() + 1)) {
      dates.push(d.toISOString().slice(0, 10));
    }
  } else {
    dates.push(...allMonthDates);
  }

  const rangeStart = dates[0] ?? allMonthDates[0];
  const rangeEnd = dates[dates.length - 1] ?? allMonthDates[allMonthDates.length - 1];

  const [{ data: employees }, { data: records }, { data: holidays }, { data: settings }] =
    await Promise.all([
      sb
        .from("employees")
        .select("id,full_name,department,designation,weekly_off")
        .is("user_id", null)
        .eq("status", "active")
        .order("full_name"),
      sb
        .from("attendance")
        .select("employee_id,work_date,status,punch_in,punch_out,worked_minutes,note")
        .gte("work_date", rangeStart)
        .lte("work_date", rangeEnd),
      sb
        .from("holidays")
        .select("holiday_date,name")
        .gte("holiday_date", rangeStart)
        .lte("holiday_date", rangeEnd),
      sb.from("attendance_settings").select("company_name").eq("id", 1).maybeSingle(),
    ]);

  const allEmps = employees ?? [];
  const selectedEmpId = params.emp && params.emp !== "all" ? Number(params.emp) : null;
  const filteredEmps = selectedEmpId
    ? allEmps.filter((e) => e.id === selectedEmpId)
    : allEmps;
  const singleEmp = selectedEmpId && filteredEmps.length === 1 ? filteredEmps[0] : null;

  const holidayMap = new Map((holidays ?? []).map((h) => [h.holiday_date, h.name]));
  const recMap = new Map<string, (typeof records extends (infer T)[] | null ? T : never)>();
  for (const r of records ?? []) {
    recMap.set(`${r.employee_id}|${r.work_date}`, r);
  }

  const companyName = settings?.company_name ?? "Krishna Texstyle";

  return (
    <div className="space-y-5">
      {/* Screen Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
        <div>
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            {companyName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance Report
          </h1>
          <p className="text-sm text-slate-500">
            Filter by Month, Employee Name, or Date Range — formatted for clean printing
          </p>
        </div>

        <PrintButton />
      </div>

      {/* Filters (Hidden when printing) */}
      <form
        method="GET"
        className="card grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 print:hidden"
      >
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">Employee Name</label>
          <select name="emp" defaultValue={params.emp ?? "all"} className="input">
            <option value="all">All Employees</option>
            {allEmps.map((e) => (
              <option key={e.id} value={e.id}>
                {e.full_name} — {e.department}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">Month</label>
          <input type="month" name="month" defaultValue={selectedMonth} className="input" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">From Date (optional)</label>
          <input type="date" name="from" defaultValue={params.from ?? ""} className="input" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">To Date (optional)</label>
          <input type="date" name="to" defaultValue={params.to ?? ""} className="input" />
        </div>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn btn-primary flex-1">
            <CalendarDays className="h-4 w-4" />
            Apply Filter
          </button>
          <a href="/monthly-report" className="btn btn-secondary px-3">
            Reset
          </a>
        </div>
      </form>

      {/* Official Print-Only Report Header */}
      <div className="hidden border-b-2 border-slate-800 pb-3 print:block">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{companyName}</h1>
            <p className="text-sm font-semibold text-slate-700">
              Attendance Report{" "}
              {singleEmp ? `— ${singleEmp.full_name} (${singleEmp.department})` : "— All Employees"}
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p>
              Period: <span className="font-semibold">{rangeStart}</span> to{" "}
              <span className="font-semibold">{rangeEnd}</span>
            </p>
            <p>Printed on: {today}</p>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-xs">
        {(Object.keys(STATUS_META) as AttStatus[]).map((k) => (
          <span key={k} className={`rounded-md px-2 py-1 font-semibold print:border print:border-slate-300 ${STATUS_META[k].pill}`}>
            {STATUS_META[k].code} = {STATUS_META[k].label}
          </span>
        ))}
      </div>

      {/* If a single employee is selected -> Color-Coded Calendar Grid (like Daily Attendance) */}
      {singleEmp ? (
        (() => {
          const firstDate = dates[0] ?? `${selectedMonth}-01`;
          const [fy, fm, fd] = firstDate.split("-").map(Number);
          const leadingBlanks = Array.from(
            { length: new Date(Date.UTC(fy, fm - 1, fd)).getUTCDay() },
            (_, i) => i
          );
          let pCount = 0, aCount = 0, hdCount = 0, plCount = 0, ulCount = 0;
          for (const d of dates) {
            const st = recMap.get(`${singleEmp.id}|${d}`)?.status;
            if (st === "P") pCount++;
            else if (st === "A") aCount++;
            else if (st === "HD") hdCount++;
            else if (st === "PL") plCount++;
            else if (st === "UL") ulCount++;
          }

          return (
            <div className="space-y-4">
              <div className="card flex flex-wrap items-center justify-between gap-3 py-3 print:rounded-none print:border print:border-slate-300 print:shadow-none">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    {singleEmp.full_name} — {singleEmp.department} ({singleEmp.designation})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Period: {rangeStart} to {rangeEnd}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-700">P: {pCount}</span>
                  <span className="rounded-lg bg-rose-100 px-2.5 py-1 text-rose-700">A: {aCount}</span>
                  <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-700">HD: {hdCount}</span>
                  <span className="rounded-lg bg-sky-100 px-2.5 py-1 text-sky-700">PL: {plCount}</span>
                  <span className="rounded-lg bg-orange-100 px-2.5 py-1 text-orange-700">UL: {ulCount}</span>
                </div>
              </div>

              <div className="card p-3 sm:p-5 print:rounded-none print:border print:border-slate-300 print:p-3 print:shadow-none">
                <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold tracking-wider text-slate-400 uppercase sm:gap-2 sm:text-xs">
                  <div>Sun</div>
                  <div>Mon</div>
                  <div>Tue</div>
                  <div>Wed</div>
                  <div>Thu</div>
                  <div>Fri</div>
                  <div>Sat</div>
                </div>

                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {leadingBlanks.map((b) => (
                    <div key={`blank-${b}`} className="min-h-[60px] rounded-xl bg-slate-50/50 sm:min-h-[80px]" />
                  ))}

                  {dates.map((d) => {
                    const rec = recMap.get(`${singleEmp.id}|${d}`);
                    const holName = holidayMap.get(d);
                    let code = rec?.status as AttStatus | undefined;
                    if (!code) {
                      if (holName) code = "H";
                      else if (isWeeklyOffDay(d, singleEmp.weekly_off ?? "None")) code = "WO";
                    }
                    const meta = code ? STATUS_META[code] : null;
                    const dayNum = Number(d.slice(8, 10));
                    const inShort = rec?.punch_in ? fmtTime(rec.punch_in) : null;
                    const outShort = rec?.punch_out ? fmtTime(rec.punch_out) : null;

                    return (
                      <div
                        key={d}
                        className={`flex min-h-[60px] flex-col justify-between rounded-xl border p-1.5 sm:min-h-[80px] sm:p-2 ${
                          meta
                            ? meta.bg
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className="text-xs font-bold text-slate-800 sm:text-sm">{dayNum}</span>
                          {meta && (
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${meta.pill}`}>
                              {meta.code}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 hidden sm:block print:block">
                          {meta && (
                            <p className={`truncate text-[11px] font-medium ${meta.text}`}>
                              {meta.label}
                            </p>
                          )}
                          {inShort && (code === "P" || code === "HD") && (
                            <p className="truncate text-[10px] text-slate-500">
                              {inShort}{outShort && outShort !== "—" ? `–${outShort}` : ""}
                            </p>
                          )}
                          {rec?.note && (
                            <p className="truncate text-[10px] font-medium text-indigo-600">
                              {rec.note}
                            </p>
                          )}
                          {holName && (
                            <p className="truncate text-[10px] font-medium text-purple-600">
                              {holName}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        /* All Employees Matrix Report (Date-wise columns) */
        <div className="card overflow-hidden p-0 print:rounded-none print:border print:border-slate-300 print:shadow-none">
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full border-collapse text-left text-xs print:text-[10px]">
              <thead className="bg-slate-50 font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="sticky left-0 z-10 border-b border-slate-200 bg-slate-50 px-3 py-2.5 print:static print:border-r">
                    Employee
                  </th>
                  {dates.map((d) => (
                    <th
                      key={d}
                      className="border-b border-slate-200 px-1 py-2.5 text-center print:border-r"
                      title={d}
                    >
                      {Number(d.slice(8, 10))}
                    </th>
                  ))}
                  <th className="border-b border-slate-200 px-2 py-2.5 text-center text-emerald-600 print:border-r">P</th>
                  <th className="border-b border-slate-200 px-2 py-2.5 text-center text-rose-600 print:border-r">A</th>
                  <th className="border-b border-slate-200 px-2 py-2.5 text-center text-amber-600">HD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEmps.map((e) => {
                  let pCount = 0;
                  let aCount = 0;
                  let hdCount = 0;
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/60">
                      <td className="sticky left-0 z-10 max-w-[130px] truncate bg-white px-3 py-2 font-medium whitespace-nowrap sm:max-w-none print:static print:border-r">
                        {e.full_name}
                        <span className="ml-1 hidden text-[10px] text-slate-400 sm:inline">
                          ({e.department})
                        </span>
                      </td>
                      {dates.map((d) => {
                        const rec = recMap.get(`${e.id}|${d}`);
                        let code = rec?.status as AttStatus | undefined;
                        if (!code) {
                          if (holidayMap.has(d)) code = "H";
                          else if (isWeeklyOffDay(d, e.weekly_off ?? "None")) code = "WO";
                        }
                        if (code === "P") pCount++;
                        if (code === "A") aCount++;
                        if (code === "HD") hdCount++;
                        const meta = code ? STATUS_META[code] : null;
                        return (
                          <td key={d} className="px-0.5 py-2 text-center print:border-r">
                            {meta ? (
                              <span
                                className={`inline-block min-w-[20px] rounded px-1 py-0.5 text-[10px] font-bold print:min-w-0 print:bg-transparent print:p-0 ${meta.pill}`}
                              >
                                {meta.code}
                              </span>
                            ) : (
                              <span className="text-slate-300">·</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 text-center font-bold text-emerald-600 print:border-r">{pCount}</td>
                      <td className="px-2 py-2 text-center font-bold text-rose-600 print:border-r">{aCount}</td>
                      <td className="px-2 py-2 text-center font-bold text-amber-600">{hdCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
