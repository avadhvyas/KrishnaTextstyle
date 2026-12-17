export default function Loading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-slate-200" />
        <div className="h-7 w-56 rounded-lg bg-slate-200" />
        <div className="h-4 w-72 rounded bg-slate-100" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="h-28 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70" />
        <div className="h-28 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70" />
        <div className="h-28 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70" />
        <div className="h-28 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70" />
      </div>
      <div className="h-64 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70" />
    </div>
  );
}
