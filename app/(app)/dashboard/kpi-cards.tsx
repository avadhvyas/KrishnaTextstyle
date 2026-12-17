"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Palmtree,
  Percent,
  Umbrella,
  Users,
  X,
  XCircle,
} from "lucide-react";

export type ModalEmployee = {
  id: number;
  name: string;
  department: string;
  badge: string;
  badgeClass: string;
};

export type KpiCardItem = {
  key: string;
  title: string;
  value: string | number;
  subtitle: string;
  colorClass: string;
  iconName: "users" | "present" | "absent" | "leave" | "halfday" | "off" | "unmarked" | "percent";
  employees: ModalEmployee[];
};

function CardIcon({ name, className }: { name: KpiCardItem["iconName"]; className?: string }) {
  switch (name) {
    case "users":
      return <Users className={className} />;
    case "present":
      return <CheckCircle2 className={className} />;
    case "absent":
      return <XCircle className={className} />;
    case "leave":
      return <Umbrella className={className} />;
    case "halfday":
      return <Clock className={className} />;
    case "off":
      return <Palmtree className={className} />;
    case "unmarked":
      return <AlertCircle className={className} />;
    case "percent":
      return <Percent className={className} />;
  }
}

export default function KpiCards({
  cards,
  selectedMonth,
  isAdminView,
}: {
  cards: KpiCardItem[];
  selectedMonth: string;
  isAdminView: boolean;
}) {
  const [activeCard, setActiveCard] = useState<KpiCardItem | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveCard(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setActiveCard(c)}
            className="card group cursor-pointer text-left transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md active:scale-[0.99]"
          >
            <div className={`flex items-center justify-between text-[11px] font-semibold sm:text-xs ${c.colorClass}`}>
              <span className="truncate pr-1">{c.title}</span>
              <CardIcon name={c.iconName} className="h-4 w-4 shrink-0" />
            </div>
            <p className={`mt-2 text-2xl font-bold sm:text-3xl ${c.key === "total" ? "text-slate-900" : c.colorClass}`}>
              {c.value}
            </p>
            <div className="mt-1 flex items-center justify-between gap-1">
              <p className="truncate text-[11px] text-slate-500 sm:text-xs">{c.subtitle}</p>
              <span className="hidden text-[10px] font-medium text-indigo-600 opacity-0 transition group-hover:opacity-100 sm:inline">
                View →
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Employee List Modal */}
      {activeCard && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setActiveCard(null)}
          />
          <div className="relative z-10 flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 ${activeCard.colorClass}`}>
                  <CardIcon name={activeCard.iconName} className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{activeCard.title}</h3>
                  <p className="text-xs text-slate-500">
                    {activeCard.employees.length}{" "}
                    {activeCard.employees.length === 1 ? "employee" : "employees"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCard(null)}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              {activeCard.employees.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No employees in this category.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {activeCard.employees.map((emp) => (
                    <li
                      key={emp.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                          {emp.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {emp.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            EMP-{emp.id} · {emp.department}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${emp.badgeClass}`}>
                          {emp.badge}
                        </span>
                        {isAdminView && (
                          <Link
                            href={`/attendance?emp=${emp.id}&month=${selectedMonth}`}
                            onClick={() => setActiveCard(null)}
                            title="Open in Daily Attendance"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-indigo-600"
                          >
                            <CalendarCheck className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
