"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { Check, Eraser, Loader2, Sparkles } from "lucide-react";
import { STATUS_META, type AttStatus } from "@/lib/attendance";

export type CalendarDayInfo = {
  date: string;
  dayNum: number;
  isWeeklyOff: boolean;
  holidayName: string | null;
  status: AttStatus | null;
  inTime: string | null;
  outTime: string | null;
  note: string | null;
};

const MODES: (AttStatus | "CLEAR")[] = ["P", "A", "HD", "PL", "UL", "H", "WO", "CLEAR"];

export default function AttendanceCalendar({
  employeeId,
  month,
  firstWeekdayOffset,
  days,
  canEdit,
  onMarkDay,
  onMarkAllWorkingPresent,
}: {
  employeeId: number;
  month: string;
  firstWeekdayOffset: number;
  days: CalendarDayInfo[];
  canEdit: boolean;
  onMarkDay: (formData: FormData) => Promise<void>;
  onMarkAllWorkingPresent: (formData: FormData) => Promise<void>;
}) {
  const [mode, setMode] = useState<AttStatus | "CLEAR">("P");
  const [inTime, setInTime] = useState("09:30");
  const [outTime, setOutTime] = useState("17:30");
  const [note, setNote] = useState("");
  const [busyDate, setBusyDate] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [optimisticDays, applyOptimistic] = useOptimistic(
    days,
    (
      state: CalendarDayInfo[],
      update: { date: string; status: AttStatus | null; inTime: string | null; outTime: string | null; note: string | null }
    ) =>
      state.map((item) =>
        item.date === update.date
          ? {
              ...item,
              status: update.status,
              inTime: update.inTime,
              outTime: update.outTime,
              note: update.note,
            }
          : item
      )
  );

  useEffect(() => {
    setNote("");
  }, [employeeId, month]);

  const handleDayClick = (d: CalendarDayInfo) => {
    if (!canEdit || pending) return;
    // If clicking a cell that already has the active status, toggle to CLEAR
    const nextStatus = d.status === mode ? "CLEAR" : mode;
    setBusyDate(d.date);
    const fd = new FormData();
    fd.set("employee_id", String(employeeId));
    fd.set("month", month);
    fd.set("work_date", d.date);
    fd.set("status", nextStatus);
    fd.set("punch_in_time", inTime);
    fd.set("punch_out_time", outTime);
    fd.set("note", note);
    const currentNote = note.trim() || null;
    startTransition(async () => {
      applyOptimistic({
        date: d.date,
        status: nextStatus === "CLEAR" ? null : nextStatus,
        inTime: nextStatus === "P" || nextStatus === "HD" ? inTime : null,
        outTime: nextStatus === "P" || nextStatus === "HD" ? outTime : null,
        note: nextStatus === "CLEAR" ? null : currentNote,
      });
      setNote("");
      await onMarkDay(fd);
      setBusyDate(null);
    });
  };

  const handleBulkPresent = () => {
    if (!canEdit || pending) return;
    setBusyDate("ALL");
    const fd = new FormData();
    fd.set("employee_id", String(employeeId));
    fd.set("month", month);
    fd.set("punch_in_time", inTime);
    fd.set("punch_out_time", outTime);
    startTransition(async () => {
      await onMarkAllWorkingPresent(fd);
      setBusyDate(null);
    });
  };

  const leadingBlanks = Array.from({ length: firstWeekdayOffset }, (_, i) => i);

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="card space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                1. Click Mode (Default: Present) — Then Click Any Date Below
              </h2>
              <p className="text-xs text-slate-500">
                Select a status below and click any date on the calendar to mark it immediately. Click again to clear.
              </p>
            </div>
            <button
              type="button"
              onClick={handleBulkPresent}
              disabled={pending}
              className="btn btn-secondary shrink-0 text-xs"
            >
              {busyDate === "ALL" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-emerald-600" />}
              Mark All Working Days Present (P)
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {MODES.map((m) => {
              const active = mode === m;
              if (m === "CLEAR") {
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Clear
                  </button>
                );
              }
              const meta = STATUS_META[m];
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900 " + meta.pill + " border-transparent"
                      : meta.bg + " " + meta.text
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                  <span>{meta.code}</span>
                  <span className="font-normal opacity-80">· {meta.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3 dark:border-slate-800">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                In Time (for P / HD)
              </label>
              <input
                type="time"
                value={inTime}
                onChange={(e) => setInTime(e.target.value)}
                className="input py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Out Time (for P / HD)
              </label>
              <input
                type="time"
                value={outTime}
                onChange={(e) => setOutTime(e.target.value)}
                className="input py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                Optional Remarks
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., WFH, Half day leave..."
                className="input py-1.5 text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {/* Calendar Grid */}
      <div className="card p-2.5 sm:p-5">
        <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold tracking-wider text-slate-400 uppercase sm:mb-3 sm:gap-2 sm:text-xs">
          <div>Sun</div>
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div>Sat</div>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {leadingBlanks.map((b) => (
            <div key={`blank-${b}`} className="min-h-[56px] rounded-lg bg-slate-50/50 sm:min-h-[82px] sm:rounded-xl" />
          ))}

          {optimisticDays.map((d) => {
            const meta = d.status ? STATUS_META[d.status] : null;
            const isLoading = busyDate === d.date;
            return (
              <button
                key={d.date}
                type="button"
                disabled={!canEdit || pending}
                onClick={() => handleDayClick(d)}
                className={`group relative flex min-h-[56px] flex-col justify-between rounded-lg border p-1 text-center transition sm:min-h-[82px] sm:rounded-xl sm:p-2 sm:text-left ${
                  canEdit ? "cursor-pointer active:scale-[0.97]" : "cursor-default"
                } ${
                  meta
                    ? meta.bg
                    : d.holidayName
                      ? "border-purple-200/70 bg-purple-50/40 hover:bg-purple-50"
                      : d.isWeeklyOff
                        ? "border-slate-200 bg-slate-100/70 hover:bg-slate-100"
                        : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40"
                }`}
              >
                <div className="flex flex-col items-center gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-1">
                  <span className="text-xs font-bold text-slate-800 sm:text-sm">
                    {d.dayNum}
                  </span>
                  {isLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                  ) : meta ? (
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold sm:rounded-md sm:text-[11px] ${meta.pill}`}>
                      {meta.code}
                    </span>
                  ) : d.holidayName ? (
                    <span className="rounded bg-purple-100 px-1 py-0.5 text-[9px] font-medium text-purple-700 sm:text-[10px]">
                      H
                    </span>
                  ) : d.isWeeklyOff ? (
                    <span className="rounded bg-slate-200 px-1 py-0.5 text-[9px] font-medium text-slate-600 sm:text-[10px]">
                      WO
                    </span>
                  ) : null}
                </div>

                <div className="mt-1 hidden sm:block">
                  {meta ? (
                    <p className={`truncate text-[11px] font-medium ${meta.text}`}>
                      {meta.label}
                    </p>
                  ) : d.holidayName ? (
                    <p className="truncate text-[11px] font-semibold text-purple-700" title={d.holidayName}>
                      {d.holidayName}
                    </p>
                  ) : d.isWeeklyOff ? (
                    <p className="text-[10px] text-slate-400">Weekly Off</p>
                  ) : (
                    <p className="text-[10px] text-slate-400 opacity-0 transition group-hover:opacity-100">
                      Click to mark {mode === "CLEAR" ? "Clear" : mode}
                    </p>
                  )}
                  {meta && d.holidayName && (
                    <p className="truncate text-[10px] font-medium text-purple-600" title={d.holidayName}>
                      {d.holidayName}
                    </p>
                  )}
                  {d.inTime && (d.status === "P" || d.status === "HD") && (
                    <p className="truncate text-[10px] text-slate-500">
                      {d.inTime}{d.outTime ? `–${d.outTime}` : ""}
                    </p>
                  )}
                  {d.note && (
                    <p className="truncate text-[10px] font-medium text-indigo-600" title={d.note}>
                      {d.note}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
