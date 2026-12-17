"use client";
export default function Bulk() {
  return <div className="flex gap-2">{[["Select all", "true"], ["Deselect all", "false"], ["Reset to role", ""]].map(([label, v]) =>
    <button key={label} type="button" onClick={e => e.currentTarget.form!.querySelectorAll("select").forEach(x => (x.value = v))}>{label}</button>)}</div>;
}
