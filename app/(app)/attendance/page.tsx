import { revalidatePath } from "next/cache";
import { CalendarCheck, CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { admin, can, requirePerm } from "@/lib/supabase";
import {
  computeMonthlySummary,
  getMonthDates,
  isWeeklyOffDay,
  type AttStatus,
} from "@/lib/attendance";
import AttendanceCalendar, { type CalendarDayInfo } from "./attendance-calendar";

function toIstTimestamptz(dateStr: string, timeStr: string | null | undefined) {
  if (!timeStr) return null;
  return `${dateStr}T${timeStr}:00+05:30`;
}

function calcMetrics(
  inTime: string | null,
  outTime: string | null,
  status: AttStatus,
  officeStart: string,
  graceMinutes: number,
  empWorkingHours: number
) {
  let worked_minutes: number | null = null;
  let late_minutes = 0;
  let overtime_minutes = 0;
  let is_late = false;

  if (status === "P" || status === "HD") {
    if (inTime && outTime) {
      const [ih, im] = inTime.split(":").map(Number);
      const [oh, om] = outTime.split(":").map(Number);
      let diff = oh * 60 + om - (ih * 60 + im);
      if (diff < 0) diff += 24 * 60; // overnight shift
      worked_minutes = diff;
      if (status === "P") {
        const expectedMins = Math.round(empWorkingHours * 60);
        overtime_minutes = Math.max(0, diff - expectedMins);
      }
    }
    if (inTime) {
      const [sh, sm] = officeStart.split(":").map(Number);
      const [ih, im] = inTime.split(":").map(Number);
      const afterStart = ih * 60 + im - (sh * 60 + sm);
      if (afterStart > graceMinutes) {
        is_late = true;
        late_minutes = afterStart;
      }
    }
  }
  return { worked_minutes, late_minutes, overtime_minutes, is_late };
}

async function markDay(f: FormData) {
  "use server";
  const { user } = await requirePerm("attendance", "edit");

  const parsed = z
    .object({
      employee_id: z.coerce.number().int().positive(),
      work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      status: z.enum(["P", "A", "HD", "PL", "UL", "H", "WO", "CLEAR"]),
      punch_in_time: z.string().optional(),
      punch_out_time: z.string().optional(),
      note: z.string().max(200).optional(),
    })
    .safeParse({
      employee_id: f.get("employee_id"),
      work_date: f.get("work_date"),
      status: f.get("status"),
      punch_in_time: f.get("punch_in_time") || undefined,
      punch_out_time: f.get("punch_out_time") || undefined,
      note: f.get("note") || undefined,
    });

  if (!parsed.success) return;

  const { employee_id, work_date, status, punch_in_time, punch_out_time, note } = parsed.data;
  const sb = admin();

  if (status === "CLEAR") {
    await sb.from("attendance").delete().eq("employee_id", employee_id).eq("work_date", work_date);
    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return;
  }

  const [{ data: settings }, { data: emp }] = await Promise.all([
    sb.from("attendance_settings").select("office_start,grace_minutes,default_working_hours").eq("id", 1).maybeSingle(),
    sb.from("employees").select("working_hours").eq("id", employee_id).maybeSingle(),
  ]);

  const officeStart = settings?.office_start ?? "09:30";
  const graceMinutes = settings?.grace_minutes ?? 10;
  const empHours = Number(emp?.working_hours ?? settings?.default_working_hours ?? 8);

  const isTimed = status === "P" || status === "HD";
  const inStr = isTimed ? punch_in_time || "09:30" : null;
  const outStr = isTimed ? punch_out_time || null : null;
  const metrics = calcMetrics(inStr, outStr, status, officeStart, graceMinutes, empHours);

  await sb.from("attendance").upsert(
    {
      employee_id,
      work_date,
      status,
      punch_in: toIstTimestamptz(work_date, inStr),
      punch_out: toIstTimestamptz(work_date, outStr),
      worked_minutes: metrics.worked_minutes,
      is_late: metrics.is_late,
      late_minutes: metrics.late_minutes,
      overtime_minutes: metrics.overtime_minutes,
      missed_punch_out: false,
      is_manual: true,
      marked_by: user.id,
      note: note?.trim() || null,
    },
    { onConflict: "employee_id,work_date" }
  );

  revalidatePath("/attendance");
  revalidatePath("/dashboard");
}

async function markAllWorkingPresent(f: FormData) {
  "use server";
  const { user } = await requirePerm("attendance", "edit");

  const employee_id = Number(f.get("employee_id"));
  const month = String(f.get("month"));
  const punch_in_time = String(f.get("punch_in_time") || "09:30");
  const punch_out_time = String(f.get("punch_out_time") || "17:30");
  if (!employee_id || !/^\d{4}-\d{2}$/.test(month)) return;

  const [yr, mo] = month.split("-").map(Number);
  const dates = getMonthDates(yr, mo);
  const sb = admin();

  const [{ data: emp }, { data: holidays }, { data: settings }] = await Promise.all([
    sb.from("employees").select("weekly_off,working_hours").eq("id", employee_id).single(),
    sb.from("holidays").select("holiday_date").gte("holiday_date", dates[0]).lte("holiday_date", dates[dates.length - 1]),
    sb.from("attendance_settings").select("office_start,grace_minutes,default_working_hours").eq("id", 1).maybeSingle(),
  ]);

  const holidaySet = new Set((holidays ?? []).map((h) => h.holiday_date));
  const weeklyOff = emp?.weekly_off ?? "None";
  const officeStart = settings?.office_start ?? "09:30";
  const graceMinutes = settings?.grace_minutes ?? 10;
  const empHours = Number(emp?.working_hours ?? settings?.default_working_hours ?? 8);
  const metrics = calcMetrics(punch_in_time, punch_out_time, "P", officeStart, graceMinutes, empHours);

  const rows = dates
    .filter((d) => !isWeeklyOffDay(d, weeklyOff) && !holidaySet.has(d))
    .map((d) => ({
      employee_id,
      work_date: d,
      status: "P",
      punch_in: toIstTimestamptz(d, punch_in_time),
      punch_out: toIstTimestamptz(d, punch_out_time),
      worked_minutes: metrics.worked_minutes,
      is_late: metrics.is_late,
      late_minutes: metrics.late_minutes,
      overtime_minutes: metrics.overtime_minutes,
      missed_punch_out: false,
      is_manual: true,
      marked_by: user.id,
    }));

  if (rows.length > 0) {
    await sb.from("attendance").upsert(rows, { onConflict: "employee_id,work_date" });
  }

  revalidatePath("/attendance");
  revalidatePath("/dashboard");
}

const fmtShortTime = (v?: string | null) =>
  v
    ? new Date(v).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : null;

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ emp?: string; month?: string }>;
}) {
  await requirePerm("attendance");
  const canEdit = await can("attendance", "edit");
  const sb = admin();
  const params = await searchParams;

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const selectedMonth =
    params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : today.slice(0, 7);

  const { data: employees } = await sb
    .from("employees")
    .select("id,full_name,department,designation,weekly_off,monthly_salary,status")
    .is("user_id", null)
    .eq("status", "active")
    .order("full_name");

  const empList = employees ?? [];
  const selectedEmp =
    empList.find((e) => String(e.id) === params.emp) ?? empList[0] ?? null;

  const [yr, mo] = selectedMonth.split("-").map(Number);
  const dates = getMonthDates(yr, mo);
  const firstWeekdayOffset = new Date(Date.UTC(yr, mo - 1, 1)).getUTCDay();

  const [{ data: records }, { data: holidays }, { data: settings }] = await Promise.all([
    selectedEmp
      ? sb
          .from("attendance")
          .select("*")
          .eq("employee_id", selectedEmp.id)
          .gte("work_date", dates[0])
          .lte("work_date", dates[dates.length - 1])
      : Promise.resolve({ data: [] }),
    sb.from("holidays").select("holiday_date,name").gte("holiday_date", dates[0]).lte("holiday_date", dates[dates.length - 1]),
    sb.from("attendance_settings").select("half_day_value").eq("id", 1).maybeSingle(),
  ]);

  const holidayMap = new Map((holidays ?? []).map((h) => [h.holiday_date, h.name]));
  const holidaySet = new Set(holidayMap.keys());
  const recMap = new Map((records ?? []).map((r) => [r.work_date, r]));

  const days: CalendarDayInfo[] = dates.map((d) => {
    const rec = recMap.get(d);
    return {
      date: d,
      dayNum: Number(d.slice(8, 10)),
      isWeeklyOff: isWeeklyOffDay(d, selectedEmp?.weekly_off ?? "None"),
      holidayName: holidayMap.get(d) ?? null,
      status: (rec?.status as AttStatus | undefined) ?? null,
      inTime: fmtShortTime(rec?.punch_in),
      outTime: fmtShortTime(rec?.punch_out),
      note: rec?.note ?? null,
    };
  });

  const summary = selectedEmp
    ? computeMonthlySummary({
        dates,
        weeklyOff: selectedEmp.weekly_off ?? "None",
        holidayDates: holidaySet,
        recordsByDate: recMap,
        monthlySalary: Number(selectedEmp.monthly_salary ?? 0),
        halfDayValue: Number(settings?.half_day_value ?? 0.5),
      })
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Daily Attendance (Calendar Entry)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Select an employee and month, then click any date to mark Present (P) or other status
          </p>
        </div>
      </div>

      {/* Employee & Month Selector */}
      <form method="GET" className="card flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Select Employee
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
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            Select Month
          </label>
          <input type="month" name="month" defaultValue={selectedMonth} className="input" />
        </div>
        <button type="submit" className="btn btn-primary">
          <CalendarCheck className="h-4 w-4" />
          Load Calendar
        </button>
      </form>

      {selectedEmp && summary ? (
        <>
          {/* Selected Employee Monthly Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <div className="card p-3.5">
              <p className="text-[11px] font-medium text-slate-500">Working Days</p>
              <p className="mt-1 text-xl font-bold">{summary.workingDays}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium text-emerald-600">Present (P)</p>
              <p className="mt-1 text-xl font-bold text-emerald-600">{summary.P}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium text-rose-600">Absent (A)</p>
              <p className="mt-1 text-xl font-bold text-rose-600">{summary.A}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium text-amber-600">Half Day (HD)</p>
              <p className="mt-1 text-xl font-bold text-amber-600">{summary.HD}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium text-sky-600">Paid Leave (PL)</p>
              <p className="mt-1 text-xl font-bold text-sky-600">{summary.PL}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium text-orange-600">Unpaid (UL)</p>
              <p className="mt-1 text-xl font-bold text-orange-600">{summary.UL}</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-medium text-indigo-600">Attendance %</p>
              <p className="mt-1 flex items-center gap-1 text-xl font-bold text-indigo-600">
                <CheckCircle2 className="h-4 w-4" />
                {summary.attendancePct.toFixed(1)}%
              </p>
            </div>
          </div>

          <AttendanceCalendar
            employeeId={selectedEmp.id}
            month={selectedMonth}
            firstWeekdayOffset={firstWeekdayOffset}
            days={days}
            canEdit={canEdit}
            onMarkDay={markDay}
            onMarkAllWorkingPresent={markAllWorkingPresent}
          />
        </>
      ) : (
        <div className="card text-center text-sm text-slate-500">
          No active employees found. Add employees in Employee Master first.
        </div>
      )}
    </div>
  );
}
