import { redirect } from "next/navigation";
import { db, requireUser } from "@/lib/supabase";
import AdminShell, { type NavMenu } from "./sidebar-nav";

async function logout() {
  "use server";
  await (await db()).auth.signOut();
  redirect("/login");
}

export default async function Shell({ children }: { children: React.ReactNode }) {
  const { s, user } = await requireUser();
  const [{ data: menus }, { data: profile }, { data: settings }] = await Promise.all([
    s.rpc("my_menus"),
    s.from("profiles").select("full_name,email").eq("id", user.id).maybeSingle(),
    s.from("attendance_settings").select("company_name").eq("id", 1).maybeSingle(),
  ]);

  return (
    <AdminShell
      menus={(menus ?? []) as NavMenu[]}
      userName={profile?.full_name ?? user.email ?? "User"}
      userEmail={(profile?.email ?? user.email ?? "").replace("@mobile.ems.local", "")}
      companyName={settings?.company_name ?? "Your Company Name Pvt. Ltd."}
      logoutAction={logout}
    >
      {children}
    </AdminShell>
  );
}
