"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Clock,
  FileBarChart2,
  FolderKanban,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Palmtree,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useState } from "react";
import { PwaInstallButton } from "../pwa-install";

export type NavMenu = {
  id: number;
  parent_id: number | null;
  menu_name: string;
  menu_key: string;
  route: string | null;
};

function getIcon(key: string) {
  switch (key) {
    case "start_here":
      return <BookOpen className="h-[18px] w-[18px] shrink-0" />;
    case "punch":
      return <LayoutDashboard className="h-[18px] w-[18px] shrink-0" />;
    case "attendance":
      return <CalendarCheck className="h-[18px] w-[18px] shrink-0" />;
    case "employees":
      return <IdCard className="h-[18px] w-[18px] shrink-0" />;
    case "monthly_summary":
    case "salary_report":
      return <FileBarChart2 className="h-[18px] w-[18px] shrink-0" />;
    case "monthly_report":
      return <CalendarDays className="h-[18px] w-[18px] shrink-0" />;
    case "salary":
    case "salary_register":
      return <Wallet className="h-[18px] w-[18px] shrink-0" />;
    case "holidays":
      return <Palmtree className="h-[18px] w-[18px] shrink-0" />;
    case "settings":
      return <Settings className="h-[18px] w-[18px] shrink-0" />;
    case "users":
      return <Users className="h-[18px] w-[18px] shrink-0" />;
    case "permissions":
      return <ShieldCheck className="h-[18px] w-[18px] shrink-0" />;
    default:
      return <FolderKanban className="h-[18px] w-[18px] shrink-0" />;
  }
}

function MenuTree({
  all,
  parent,
  pathname,
  expanded,
  onNavigate,
}: {
  all: NavMenu[];
  parent: number | null;
  pathname: string;
  expanded: boolean;
  onNavigate?: () => void;
}) {
  const items = all.filter((m) => m.parent_id === parent);
  if (items.length === 0) return null;

  return (
    <ul className={parent ? "mt-1 space-y-1" : "space-y-1"}>
      {items.map((m) => {
        const active = m.route ? pathname === m.route || pathname.startsWith(m.route + "/") : false;
        return (
          <li key={m.id}>
            {m.route ? (
              <Link
                href={m.route}
                prefetch={true}
                onClick={onNavigate}
                title={!expanded ? m.menu_name : undefined}
                className={`group flex items-center rounded-xl py-2.5 text-sm font-medium transition-all ${
                  expanded ? "gap-3 px-3" : "justify-center px-2"
                } ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {getIcon(m.menu_key)}
                {expanded && <span className="truncate">{m.menu_name}</span>}
              </Link>
            ) : expanded ? (
              <div className="px-3 pt-4 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                {m.menu_name}
              </div>
            ) : (
              <div className="my-2 border-t border-slate-100" />
            )}
            <MenuTree
              all={all}
              parent={m.id}
              pathname={pathname}
              expanded={expanded}
              onNavigate={onNavigate}
            />
          </li>
        );
      })}
    </ul>
  );
}

export default function AdminShell({
  menus,
  userName,
  userEmail,
  companyName,
  logoutAction,
  children,
}: {
  menus: NavMenu[];
  userName: string;
  userEmail: string;
  companyName: string;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const expanded = pinned || hovered;

  const currentMenu = menus.find(
    (m) => m.route && (pathname === m.route || pathname.startsWith(m.route + "/"))
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50/80 text-slate-900 print:block print:h-auto print:overflow-visible print:bg-white">
      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 flex w-64 flex-col justify-between bg-white p-4 shadow-2xl">
            <div className="overflow-y-auto">
              <div className="mb-5 flex items-center justify-between px-1">
                <Link href="/dashboard" className="flex items-center gap-2.5">
                  <img
                    src="/images/logo.jpg"
                    alt="Krishna Texstyle"
                    className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 bg-white object-cover shadow-xs"
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-900">Krishna Texstyle</p>
                    <p className="text-[11px] text-slate-500">Attendance System</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <MenuTree
                all={menus}
                parent={null}
                pathname={pathname}
                expanded={true}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
              <PwaInstallButton variant="drawer" />
              <form action={logoutAction}>
                <button type="submit" className="btn btn-secondary w-full justify-center py-2 text-xs">
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Icon-Only / Hover-Expandable Sidebar */}
      <aside
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`z-40 hidden h-full shrink-0 flex-col justify-between border-r border-slate-200/80 bg-white transition-all duration-200 ease-out md:flex print:hidden ${
          expanded ? "w-64 shadow-xl shadow-slate-200/50" : "w-[72px]"
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto p-3">
          {/* Brand */}
          <Link
            href="/dashboard"
            className={`mb-3 flex items-center py-0.5 ${expanded ? "gap-3 px-2" : "justify-center"}`}
          >
            <img
              src="/images/logo.jpg"
              alt="Krishna Texstyle"
              className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 bg-white object-cover shadow-xs"
            />
            {expanded && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                  Krishna Texstyle
                </p>
                <p className="truncate text-[11px] font-medium text-slate-400">
                  Attendance System
                </p>
              </div>
            )}
          </Link>

          <MenuTree all={menus} parent={null} pathname={pathname} expanded={expanded} />
        </div>

        {/* Bottom User & Sign out */}
        <div className="border-t border-slate-100 p-3">
          <div className={`mb-2 flex items-center ${expanded ? "gap-2.5 px-2" : "justify-center"}`}>
            <div
              title={userName}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200"
            >
              {userName.slice(0, 2).toUpperCase()}
            </div>
            {expanded && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">{userName}</p>
                <p className="truncate text-[11px] text-slate-400">{userEmail}</p>
              </div>
            )}
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              title={!expanded ? "Sign out" : undefined}
              className={`flex w-full cursor-pointer items-center rounded-xl border border-slate-200 bg-white py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 ${
                expanded ? "justify-center gap-2 px-3" : "justify-center px-2"
              }`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {expanded && <span>Sign out</span>}
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content Area (Container-Fluid) */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden print:block print:overflow-visible">
        {/* Premium Top Admin Header (Locked at top) */}
        <header className="z-30 flex h-12 w-full shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 shadow-2xs sm:px-6 print:hidden">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Desktop Hamburger Pin/Toggle */}
            <button
              type="button"
              onClick={() => setPinned((p) => !p)}
              title={pinned ? "Collapse sidebar" : "Pin sidebar open"}
              className={`hidden cursor-pointer rounded-lg border p-2 transition md:inline-flex ${
                pinned
                  ? "border-indigo-200 bg-indigo-50 text-indigo-600"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              aria-label="Toggle sidebar"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-800">
                {currentMenu?.menu_name ?? "Dashboard"}
              </span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="hidden text-xs font-medium text-slate-500 sm:inline">
                {companyName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <PwaInstallButton variant="header" />
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {userName}
            </div>
          </div>
        </header>

        {/* Fluid Page Body (Only this scrolls) */}
        <main className="min-h-0 w-full flex-1 overflow-y-auto p-4 sm:p-6 print:overflow-visible print:p-0">{children}</main>
      </div>
    </div>
  );
}
