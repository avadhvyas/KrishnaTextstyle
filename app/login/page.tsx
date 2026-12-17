import { redirect } from "next/navigation";
import { db } from "@/lib/supabase";
import LoginForm from "./login-form";
import { PwaInstallButton } from "../pwa-install";

const BG_URL =
  "https://image.made-in-china.com/2f0j00CqlWnJQswjYN/Water-Jet-Loom-Modern-Hydraulic-Weaving-Machine-for-Textiles-Company-From-Haijia-Water-Jet-Loom-Manufacturer.webp";

async function login(f: FormData) {
  "use server";
  const s = await db();
  const rawLogin = String(f.get("email") ?? "").trim();
  const loginEmail = rawLogin.includes("@")
    ? rawLogin
    : `${rawLogin.replace(/\D/g, "")}@mobile.ems.local`;
  const { error } = await s.auth.signInWithPassword({
    email: loginEmail,
    password: String(f.get("password")),
  });
  if (error) redirect("/login?error=1");
  const { data: menus } = await s.rpc("my_menus");
  const firstRoute = (menus as { route?: string | null }[] | null)?.find((m) => m.route)?.route;
  redirect(firstRoute ?? "/dashboard");
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="relative flex h-dvh w-full items-center justify-center overflow-y-auto p-4">
      {/* Full-Screen Textile Weaving Machine Background */}
      <img
        src={BG_URL}
        alt="Textile Weaving Machine Background"
        className="fixed inset-0 h-full w-full object-cover"
      />
      <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]" />

      {/* Centered Login Card */}
      <div className="relative z-10 w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <img
            src="/images/logo.jpg"
            alt="Krishna Texstyle Logo"
            className="mx-auto mb-3 h-14 w-14 rounded-2xl border border-white/40 bg-white object-cover shadow-lg"
          />
          <h1 className="text-2xl font-bold tracking-tight drop-shadow-sm">
            Krishna Texstyle
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-200">
            Attendance System
          </p>
        </div>

        <LoginForm action={login} error={error} />
        <PwaInstallButton variant="login" />
      </div>
    </div>
  );
}
