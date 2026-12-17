import { redirect } from "next/navigation";
import { CheckCircle2, IdCard, Save, UserPlus } from "lucide-react";
import { z } from "zod";
import { admin, can, requirePerm } from "@/lib/supabase";
import ConfirmDelete from "../confirm-delete";

async function addEmployee(f: FormData) {
  "use server";
  await requirePerm("employees", "add");
  const v = z
    .object({
      full_name: z.string().min(2),
      department: z.string().min(1),
      designation: z.string().min(1),
      joining_date: z.string().optional(),
      mobile_number: z.string().max(20).optional(),
      gender: z.enum(["Male", "Female"]),
      address: z.string().max(300).optional(),
    })
    .safeParse({
      full_name: f.get("full_name"),
      department: f.get("department"),
      designation: f.get("designation"),
      joining_date: f.get("joining_date") || undefined,
      mobile_number: f.get("mobile_number") || undefined,
      gender: f.get("gender") || "Male",
      address: f.get("address") || undefined,
    });

  if (!v.success) {
    redirect("/employees?msg=" + encodeURIComponent("Please fill all required employee fields"));
  }

  const sb = admin();
  const { error } = await sb.from("employees").insert({
    user_id: null,
    full_name: v.data.full_name,
    department: v.data.department,
    designation: v.data.designation,
    joining_date: v.data.joining_date || null,
    mobile_number: v.data.mobile_number?.trim() || null,
    gender: v.data.gender,
    address: v.data.address?.trim() || null,
    monthly_salary: 0,
    working_hours: 8,
    weekly_off: "None",
    status: "active",
  });

  if (error) {
    redirect("/employees?msg=" + encodeURIComponent(error.message));
  }

  redirect("/employees?msg=" + encodeURIComponent(`Employee ${v.data.full_name} added`));
}

async function updateEmployee(f: FormData) {
  "use server";
  await requirePerm("employees", "edit");
  const id = Number(f.get("id"));
  if (!id) return;

  const sb = admin();
  const full_name = String(f.get("full_name") ?? "").trim();
  const status = String(f.get("status")) === "inactive" ? "inactive" : "active";
  const gender = String(f.get("gender")) === "Female" ? "Female" : "Male";

  await sb
    .from("employees")
    .update({
      full_name,
      department: String(f.get("department") ?? "IT"),
      designation: String(f.get("designation") ?? "Staff"),
      joining_date: String(f.get("joining_date") || "") || null,
      mobile_number: String(f.get("mobile_number") ?? "").trim() || null,
      gender,
      address: String(f.get("address") ?? "").trim() || null,
      status,
    })
    .eq("id", id);

  redirect("/employees?msg=" + encodeURIComponent(`Updated EMP-${id}`));
}

async function deleteEmployee(f: FormData) {
  "use server";
  await requirePerm("employees", "delete");
  const id = Number(f.get("id"));
  if (!id) return;
  const sb = admin();
  await sb.from("attendance").delete().eq("employee_id", id);
  await sb.from("employees").delete().eq("id", id);
  redirect("/employees?msg=" + encodeURIComponent(`Deleted EMP-${id}`));
}

export default async function EmployeeMasterPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  await requirePerm("employees");
  const sb = admin();
  const [canAdd, canEdit, canDelete, { data: employees, error: empErr }, { data: deptRows }, { data: settings }] = await Promise.all([
    can("employees", "add"),
    can("employees", "edit"),
    can("employees", "delete"),
    sb
      .from("employees")
      .select("id,full_name,department,designation,joining_date,mobile_number,gender,address,status")
      .is("user_id", null)
      .order("id"),
    sb.from("departments").select("name").eq("is_active", true).order("name"),
    sb.from("attendance_settings").select("departments").eq("id", 1).maybeSingle(),
  ]);

  const departments =
    deptRows && deptRows.length > 0
      ? deptRows.map((d) => d.name)
      : ((settings?.departments as string[] | null) ?? [
          "HR",
          "Finance",
          "Sales",
          "IT",
          "Operations",
          "Administration",
        ]);
  const { msg } = await searchParams;
  const empList = employees ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Employee Master
        </h1>
        <p className="text-sm text-slate-500">
          Manage employee details, mobile number, gender, address, and active status
        </p>
      </div>

      {msg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {empErr && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Database update needed: run <code>supabase/migrations/007_employee_contact_fields.sql</code> in Supabase SQL Editor.
        </div>
      )}

      {canAdd && (
        <form action={addEmployee} className="card space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold">Add New Employee</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Employee Full Name</label>
              <input name="full_name" placeholder="e.g. Rahul Patel" className="input" required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Department</label>
              <select name="department" className="input" defaultValue={departments[0]}>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Designation</label>
              <input name="designation" placeholder="e.g. Weaver" className="input" defaultValue="Staff" required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Joining Date</label>
              <input name="joining_date" type="date" className="input" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Mobile Number</label>
              <input name="mobile_number" type="tel" placeholder="e.g. 9876543210" className="input" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Gender</label>
              <select name="gender" className="input" defaultValue="Male">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-slate-600">Address</label>
              <input name="address" placeholder="Full address" className="input" />
            </div>
            <div className="flex items-end sm:col-span-2 lg:col-span-4 justify-end">
              <button type="submit" className="btn btn-primary">
                <UserPlus className="h-4 w-4" />
                Add Employee
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="card overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <IdCard className="h-4 w-4 text-slate-500" />
          <h2 className="text-base font-semibold">Employees ({empList.length})</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Employee Name</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Gender</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3">Status</th>
                {(canEdit || canDelete) && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {empList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-sm text-slate-500">
                    No employees added yet. Use the form above to add your first employee.
                  </td>
                </tr>
              ) : (
                empList.map((e) => {
                  const formId = `emp-form-${e.id}`;
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-500">
                        EMP-{e.id}
                        {canEdit && (
                          <form id={formId} action={updateEmployee}>
                            <input type="hidden" name="id" value={e.id} />
                          </form>
                        )}
                      </td>
                      <td className="min-w-[150px] px-4 py-3">
                        {canEdit ? (
                          <input
                            form={formId}
                            name="full_name"
                            defaultValue={e.full_name}
                            className="input py-1 text-xs font-medium"
                          />
                        ) : (
                          <p className="font-medium">{e.full_name}</p>
                        )}
                      </td>
                      <td className="min-w-[120px] px-4 py-3">
                        {canEdit ? (
                          <select form={formId} name="department" defaultValue={e.department} className="input py-1 text-xs">
                            {departments.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        ) : (
                          e.department
                        )}
                      </td>
                      <td className="min-w-[110px] px-4 py-3">
                        {canEdit ? (
                          <input form={formId} name="designation" defaultValue={e.designation} className="input py-1 text-xs" />
                        ) : (
                          e.designation
                        )}
                      </td>
                      <td className="min-w-[125px] px-4 py-3">
                        {canEdit ? (
                          <input
                            form={formId}
                            name="mobile_number"
                            type="tel"
                            defaultValue={e.mobile_number ?? ""}
                            placeholder="Mobile"
                            className="input py-1 text-xs"
                          />
                        ) : (
                          e.mobile_number || "—"
                        )}
                      </td>
                      <td className="min-w-[100px] px-4 py-3">
                        {canEdit ? (
                          <select form={formId} name="gender" defaultValue={e.gender ?? "Male"} className="input py-1 text-xs">
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                          </select>
                        ) : (
                          e.gender || "Male"
                        )}
                      </td>
                      <td className="min-w-[170px] px-4 py-3">
                        {canEdit ? (
                          <input
                            form={formId}
                            name="address"
                            defaultValue={e.address ?? ""}
                            placeholder="Address"
                            className="input py-1 text-xs"
                          />
                        ) : (
                          e.address || "—"
                        )}
                      </td>
                      <td className="min-w-[105px] px-4 py-3">
                        {canEdit ? (
                          <select form={formId} name="status" defaultValue={e.status} className="input py-1 text-xs">
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                          </select>
                        ) : (
                          e.status
                        )}
                      </td>
                      {(canEdit || canDelete) && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canEdit && (
                              <button form={formId} type="submit" className="btn btn-secondary px-2.5 py-1 text-xs">
                                <Save className="h-3.5 w-3.5" />
                                Save
                              </button>
                            )}
                            {canDelete && (
                              <ConfirmDelete
                                action={deleteEmployee}
                                itemId={e.id}
                                itemName={`${e.full_name} (EMP-${e.id})`}
                              />
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
