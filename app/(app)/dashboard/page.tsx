import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { admin, can, requirePerm } from "@/lib/supabase";
import { getMonthDates, isWeeklyOffDay, STATUS_META, type AttStatus } from "@/lib/attendance";
import KpiCards, { type KpiCardItem, type ModalEmployee } from "./kpi-cards";

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; month?: string }>;
}) {
  await requirePerm("punch");
  const sb = admin();
  const isAdminView = await can("attendance", "view");
  const params = await searchParams;

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const selectedDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today;
  const selectedMonth =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : selectedDate.slice(0, 7);

  const [yr, mo] = selectedMonth.split("-").map(Number);
  const monthDates = getMonthDates(yr, mo);
  const monthStart = monthDates[0];
  const monthEnd = monthDates[monthDates.length - 1];

  const [{ data: employees }, { data: monthAttendance }, { data: holidays }, { data: settings }] =
    await Promise.all([
      sb.from("employees").select("id,full_name,status,department,weekly_off").is("user_id", null).order("full_name"),
      sb
        .from("attendance")
        .select("employee_id,work_date,status,is_late,worked_minutes")
        .gte("work_date", monthStart)
        .lte("work_date", monthEnd),
      sb.from("holidays").select("holiday_date").gte("holiday_date", monthStart).lte("holiday_date", monthEnd),
      sb.from("attendance_settings").select("company_name,half_day_value").eq("id", 1).maybeSingle(),
    ]);

  const empList = employees ?? [];
  const activeEmps = empList.filter((e) => e.status === "active");
  const inactiveCount = empList.length - activeEmps.length;
  const holidaySet = new Set((holidays ?? []).map((h) => h.holiday_date));
  const halfDayVal = Number(settings?.half_day_value ?? 0.5);

  const attList = monthAttendance ?? [];
  const dayRecords = attList.filter((r) => r.work_date === selectedDate);
  const dayByEmp = new Map(dayRecords.map((r) => [r.employee_id, r]));

  const presentList: ModalEmployee[] = [];
  const absentList: ModalEmployee[] = [];
  const leaveList: ModalEmployee[] = [];
  const halfDayList: ModalEmployee[] = [];
  const offList: ModalEmployee[] = [];
  const unmarkedList: ModalEmployee[] = [];
  const activeModalList: ModalEmployee[] = [];

  let paidLeaveToday = 0;
  let unpaidLeaveToday = 0;
  let holidayToday = 0;
  let weeklyOffToday = 0;

  const toModalEmp = (e: (typeof activeEmps)[number], badge: string, badgeClass: string): ModalEmployee => ({
    id: e.id,
    name: e.full_name,
    department: e.department || "General",
    badge,
    badgeClass,
  });

  for (const e of activeEmps) {
    const rec = dayByEmp.get(e.id);
    const st = rec?.status as AttStatus | undefined;

    if (st === "P") {
      const item = toModalEmp(e, "P · Present", STATUS_META.P.pill);
      presentList.push(item);
      activeModalList.push(item);
    } else if (st === "A") {
      const item = toModalEmp(e, "A · Absent", STATUS_META.A.pill);
      absentList.push(item);
      activeModalList.push(item);
    } else if (st === "PL") {
      paidLeaveToday++;
      const item = toModalEmp(e, "PL · Paid Leave", STATUS_META.PL.pill);
      leaveList.push(item);
      activeModalList.push(item);
    } else if (st === "UL") {
      unpaidLeaveToday++;
      const item = toModalEmp(e, "UL · Unpaid Leave", STATUS_META.UL.pill);
      leaveList.push(item);
      activeModalList.push(item);
    } else if (st === "HD") {
      const item = toModalEmp(e, "HD · Half Day", STATUS_META.HD.pill);
      halfDayList.push(item);
      activeModalList.push(item);
    } else if (st === "H" || (!st && holidaySet.has(selectedDate))) {
      holidayToday++;
      const item = toModalEmp(e, "H · Holiday", STATUS_META.H.pill);
      offList.push(item);
      activeModalList.push(item);
    } else if (st === "WO" || (!st && isWeeklyOffDay(selectedDate, e.weekly_off ?? "None"))) {
      weeklyOffToday++;
      const item = toModalEmp(e, "WO · Weekly Off", STATUS_META.WO.pill);
      offList.push(item);
      activeModalList.push(item);
    } else {
      const item = toModalEmp(e, "Not Marked", "bg-orange-100 text-orange-700");
      unmarkedList.push(item);
      activeModalList.push(item);
    }
  }

  // Monthly Attendance %
  let totalWorkingDaysAll = 0;
  let totalWeightedPresentAll = 0;
  const attByEmpMonth = new Map<number, typeof attList>();
  for (const r of attList) {
    const arr = attByEmpMonth.get(r.employee_id) ?? [];
    arr.push(r);
    attByEmpMonth.set(r.employee_id, arr);
  }

  const monthlyPctList: ModalEmployee[] = [];
  for (const e of activeEmps) {
    const empRecs = attByEmpMonth.get(e.id) ?? [];
    let empWork = 0;
    let empPres = 0;
    for (const d of monthDates) {
      if (!isWeeklyOffDay(d, e.weekly_off ?? "None") && !holidaySet.has(d)) {
        totalWorkingDaysAll++;
        empWork++;
      }
    }
    for (const r of empRecs) {
      if (r.status === "P") {
        totalWeightedPresentAll += 1;
        empPres += 1;
      } else if (r.status === "HD") {
        totalWeightedPresentAll += halfDayVal;
        empPres += halfDayVal;
      }
    }
    const empPct = empWork > 0 ? (empPres / empWork) * 100 : 0;
    monthlyPctList.push(
      toModalEmp(e, `${empPct.toFixed(1)}%`, "bg-indigo-100 text-indigo-700")
    );
  }
  const monthlyPct =
    totalWorkingDaysAll > 0 ? (totalWeightedPresentAll / totalWorkingDaysAll) * 100 : 0;

  const pctOfActive = (n: number) =>
    activeEmps.length > 0 ? `${Math.round((n / activeEmps.length) * 100)}% of active` : "0%";

  const kpiCards: KpiCardItem[] = [
    {
      key: "total",
      title: "TOTAL ACTIVE EMPLOYEES",
      value: activeEmps.length,
      subtitle: `Inactive: ${inactiveCount}`,
      colorClass: "text-slate-500",
      iconName: "users",
      employees: activeModalList,
    },
    {
      key: "present",
      title: "PRESENT TODAY",
      value: presentList.length,
      subtitle: pctOfActive(presentList.length),
      colorClass: "text-emerald-600",
      iconName: "present",
      employees: presentList,
    },
    {
      key: "absent",
      title: "ABSENT TODAY",
      value: absentList.length,
      subtitle: pctOfActive(absentList.length),
      colorClass: "text-rose-600",
      iconName: "absent",
      employees: absentList,
    },
    {
      key: "leave",
      title: "EMPLOYEES ON LEAVE",
      value: leaveList.length,
      subtitle: `Paid: ${paidLeaveToday} · Unpaid: ${unpaidLeaveToday}`,
      colorClass: "text-sky-600",
      iconName: "leave",
      employees: leaveList,
    },
    {
      key: "halfday",
      title: "HALF DAY TODAY",
      value: halfDayList.length,
      subtitle: `Counted as ${halfDayVal} present`,
      colorClass: "text-amber-600",
      iconName: "halfday",
      employees: halfDayList,
    },
    {
      key: "off",
      title: "HOLIDAY / WEEKLY OFF",
      value: offList.length,
      subtitle: `Holiday: ${holidayToday} · Weekly Off: ${weeklyOffToday}`,
      colorClass: "text-purple-600",
      iconName: "off",
      employees: offList,
    },
    {
      key: "unmarked",
      title: "NOT MARKED YET",
      value: unmarkedList.length,
      subtitle: "Active staff with no entry",
      colorClass: "text-orange-600",
      iconName: "unmarked",
      employees: unmarkedList,
    },
    {
      key: "monthly_pct",
      title: "MONTHLY ATTENDANCE %",
      value: `${monthlyPct.toFixed(1)}%`,
      subtitle: `${selectedMonth} (all active)`,
      colorClass: "text-indigo-600",
      iconName: "percent",
      employees: monthlyPctList,
    },
  ];

  // Department-wise breakdown
  const depts = Array.from(new Set(activeEmps.map((e) => e.department || "General"))).sort();
  const deptRows = depts.map((dept) => {
    const members = activeEmps.filter((e) => (e.department || "General") === dept);
    let p = 0,
      a = 0,
      l = 0,
      hd = 0,
      nm = 0,
      mWork = 0,
      mPres = 0;
    for (const m of members) {
      const rec = dayByEmp.get(m.id);
      const st = rec?.status;
      if (st === "P") p++;
      else if (st === "A") a++;
      else if (st === "PL" || st === "UL") l++;
      else if (st === "HD") hd++;
      else if (
        st !== "H" &&
        st !== "WO" &&
        !holidaySet.has(selectedDate) &&
        !isWeeklyOffDay(selectedDate, m.weekly_off ?? "None")
      ) {
        nm++;
      }

      for (const d of monthDates) {
        if (!isWeeklyOffDay(d, m.weekly_off ?? "None") && !holidaySet.has(d)) mWork++;
      }
      for (const r of attByEmpMonth.get(m.id) ?? []) {
        if (r.status === "P") mPres += 1;
        else if (r.status === "HD") mPres += halfDayVal;
      }
    }
    return {
      dept,
      active: members.length,
      p,
      a,
      l,
      hd,
      nm,
      pct: mWork > 0 ? (mPres / mWork) * 100 : 0,
    };
  });

  // Daily chart data for selected month
  const dailyChart = monthDates.map((d) => {
    const recs = attList.filter((r) => r.work_date === d);
    return {
      day: Number(d.slice(8, 10)),
      P: recs.filter((r) => r.status === "P").length,
      HD: recs.filter((r) => r.status === "HD").length,
      L: recs.filter((r) => r.status === "PL" || r.status === "UL").length,
      A: recs.filter((r) => r.status === "A").length,
    };
  });

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            {settings?.company_name ?? "Attendance Dashboard"}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Showing attendance for <span className="font-medium text-slate-700">{selectedDate}</span> · Click any card to view employees
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form method="GET" className="flex flex-wrap items-center gap-2">
            <input type="date" name="date" defaultValue={selectedDate} className="input w-auto" />
            <input type="month" name="month" defaultValue={selectedMonth} className="input w-auto" />
            <button type="submit" className="btn btn-secondary">
              Apply
            </button>
          </form>
          {isAdminView && (
            <Link href={`/attendance?month=${selectedMonth}`} className="btn btn-primary">
              <CalendarCheck className="h-4 w-4" />
              Mark Attendance
            </Link>
          )}
        </div>
      </div>

      {/* 8 Interactive KPI Cards with Employee List Modals */}
      <KpiCards cards={kpiCards} selectedMonth={selectedMonth} isAdminView={isAdminView} />

      {/* Department-Wise Attendance Table */}
      <div className="card overflow-hidden p-0">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold">Department-wise Attendance</h2>
          <p className="text-xs text-slate-500">
            Selected date: {selectedDate} · Monthly % for {selectedMonth}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3 text-center">Active</th>
                <th className="px-5 py-3 text-center">Present</th>
                <th className="px-5 py-3 text-center">Absent</th>
                <th className="px-5 py-3 text-center">Leave</th>
                <th className="px-5 py-3 text-center">Half Day</th>
                <th className="px-5 py-3 text-center">Not Marked</th>
                <th className="px-5 py-3 text-right">Monthly %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {deptRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-6 text-center text-slate-500">
                    No active employees found.
                  </td>
                </tr>
              ) : (
                deptRows.map((d) => (
                  <tr key={d.dept} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium">{d.dept}</td>
                    <td className="px-5 py-3 text-center">{d.active}</td>
                    <td className="px-5 py-3 text-center font-semibold text-emerald-600">{d.p}</td>
                    <td className="px-5 py-3 text-center font-semibold text-rose-600">{d.a}</td>
                    <td className="px-5 py-3 text-center font-semibold text-sky-600">{d.l}</td>
                    <td className="px-5 py-3 text-center font-semibold text-amber-600">{d.hd}</td>
                    <td className="px-5 py-3 text-center text-slate-500">{d.nm}</td>
                    <td className="px-5 py-3 text-right font-semibold">{d.pct.toFixed(1)}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Monthly Attendance Bar Chart */}
      <div className="card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Monthly Attendance Chart ({selectedMonth})</h2>
            <p className="text-xs text-slate-500">Employees per day across the month</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Present</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-amber-400" /> Half Day</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-sky-500" /> Leave</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-rose-500" /> Absent</span>
          </div>
        </div>
        <div className="flex h-36 items-end gap-1 overflow-x-auto pt-4">
          {dailyChart.map((c) => {
            const total = c.P + c.HD + c.L + c.A;
            const maxH = Math.max(activeEmps.length, 1);
            const hPct = (n: number) => `${Math.round((n / maxH) * 100)}%`;
            return (
              <div key={c.day} className="flex min-w-[18px] flex-1 flex-col items-center gap-1">
                <div
                  className="flex h-28 w-full flex-col-reverse overflow-hidden rounded-t bg-slate-100"
                  title={`Day ${c.day}: P=${c.P}, HD=${c.HD}, Leave=${c.L}, A=${c.A}`}
                >
                  {c.P > 0 && <div style={{ height: hPct(c.P) }} className="w-full bg-emerald-500" />}
                  {c.HD > 0 && <div style={{ height: hPct(c.HD) }} className="w-full bg-amber-400" />}
                  {c.L > 0 && <div style={{ height: hPct(c.L) }} className="w-full bg-sky-500" />}
                  {c.A > 0 && <div style={{ height: hPct(c.A) }} className="w-full bg-rose-500" />}
                </div>
                <span className={`text-[10px] ${total > 0 ? "font-semibold text-slate-700" : "text-slate-400"}`}>
                  {c.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
