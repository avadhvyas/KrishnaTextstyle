export type AttStatus = "P" | "A" | "HD" | "PL" | "UL" | "H" | "WO";

export const STATUS_META: Record<
  AttStatus,
  { code: AttStatus; label: string; short: string; bg: string; text: string; pill: string }
> = {
  P: {
    code: "P",
    label: "Present",
    short: "P",
    bg: "bg-emerald-50 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-800",
    text: "text-emerald-700 dark:text-emerald-300",
    pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  A: {
    code: "A",
    label: "Absent",
    short: "A",
    bg: "bg-rose-50 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/40 dark:border-rose-800",
    text: "text-rose-700 dark:text-rose-300",
    pill: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
  },
  HD: {
    code: "HD",
    label: "Half Day",
    short: "HD",
    bg: "bg-amber-50 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/40 dark:border-amber-800",
    text: "text-amber-700 dark:text-amber-300",
    pill: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  },
  PL: {
    code: "PL",
    label: "Paid Leave",
    short: "PL",
    bg: "bg-sky-50 border-sky-200 hover:bg-sky-100 dark:bg-sky-950/40 dark:border-sky-800",
    text: "text-sky-700 dark:text-sky-300",
    pill: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  },
  UL: {
    code: "UL",
    label: "Unpaid Leave",
    short: "UL",
    bg: "bg-orange-50 border-orange-200 hover:bg-orange-100 dark:bg-orange-950/40 dark:border-orange-800",
    text: "text-orange-700 dark:text-orange-300",
    pill: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300",
  },
  H: {
    code: "H",
    label: "Holiday",
    short: "H",
    bg: "bg-purple-50 border-purple-200 hover:bg-purple-100 dark:bg-purple-950/40 dark:border-purple-800",
    text: "text-purple-700 dark:text-purple-300",
    pill: "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300",
  },
  WO: {
    code: "WO",
    label: "Weekly Off",
    short: "WO",
    bg: "bg-slate-100 border-slate-200 hover:bg-slate-200 dark:bg-slate-800/70 dark:border-slate-700",
    text: "text-slate-600 dark:text-slate-300",
    pill: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  },
};

export const WEEKLY_OFF_OPTIONS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Saturday & Sunday",
  "None",
] as const;

export function isWeeklyOffDay(dateStr: string, weeklyOff: string): boolean {
  if (!weeklyOff || weeklyOff === "None") return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dayName = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
  if (weeklyOff === "Saturday & Sunday") {
    return dayName === "Saturday" || dayName === "Sunday";
  }
  return dayName === weeklyOff;
}

export function getMonthDates(year: number, month: number): string[] {
  const days = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, "0");
  return Array.from({ length: days }, (_, i) => `${year}-${mm}-${String(i + 1).padStart(2, "0")}`);
}

export function computeMonthlySummary(opts: {
  dates: string[];
  weeklyOff: string;
  holidayDates: Set<string>;
  recordsByDate: Map<string, { status?: string; late_minutes?: number; overtime_minutes?: number }>;
  monthlySalary: number;
  halfDayValue: number;
}) {
  const { dates, weeklyOff, holidayDates, recordsByDate, monthlySalary, halfDayValue } = opts;

  let weeklyOffDays = 0;
  let holidayDays = 0;
  let workingDays = 0;
  let P = 0;
  let A = 0;
  let HD = 0;
  let PL = 0;
  let UL = 0;
  let H = 0;
  let WO = 0;
  let lateMinutes = 0;
  let overtimeMinutes = 0;
  let unmarkedWorkingDays = 0;

  for (const d of dates) {
    const isWO = isWeeklyOffDay(d, weeklyOff);
    const isHol = holidayDates.has(d);
    if (isWO) weeklyOffDays++;
    else if (isHol) holidayDays++;
    else workingDays++;

    const rec = recordsByDate.get(d);
    if (rec?.status) {
      if (rec.status === "P") P++;
      else if (rec.status === "A") A++;
      else if (rec.status === "HD") HD++;
      else if (rec.status === "PL") PL++;
      else if (rec.status === "UL") UL++;
      else if (rec.status === "H") H++;
      else if (rec.status === "WO") WO++;
      lateMinutes += rec.late_minutes ?? 0;
      overtimeMinutes += rec.overtime_minutes ?? 0;
    } else if (!isWO && !isHol) {
      unmarkedWorkingDays++;
    }
  }

  const attendancePct = workingDays > 0 ? ((P + HD * halfDayValue) / workingDays) * 100 : 0;
  const perDaySalary = workingDays > 0 ? monthlySalary / workingDays : 0;
  const deduction = (A + UL + HD * (1 - halfDayValue)) * perDaySalary;
  const netPayable = Math.max(0, monthlySalary - deduction);

  return {
    calendarDays: dates.length,
    workingDays,
    weeklyOffDays,
    holidayDays,
    P,
    A,
    HD,
    PL,
    UL,
    H,
    WO,
    lateMinutes,
    overtimeMinutes,
    unmarkedWorkingDays,
    attendancePct,
    monthlySalary,
    perDaySalary,
    deduction,
    netPayable,
  };
}
