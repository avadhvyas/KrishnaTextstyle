import { redirect } from "next/navigation";
import { db } from "@/lib/supabase";

export default async function Home() {
  const s = await db();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: menus } = await s.rpc("my_menus");
  const firstRoute = (menus as { route?: string | null }[] | null)?.find((m) => m.route)?.route;
  redirect(firstRoute ?? "/dashboard");
}
