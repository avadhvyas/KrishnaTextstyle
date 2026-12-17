"use client";

import { useEffect, useState } from "react";
import { Lock, Mail } from "lucide-react";

const STORAGE_KEY = "ems_remembered_creds";

export default function LoginForm({
  action,
  error,
}: {
  action: (formData: FormData) => Promise<void>;
  error?: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { email?: string; password?: string };
        if (parsed.email) setEmail(parsed.email);
        if (parsed.password) setPassword(parsed.password);
        setRemember(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSubmit = () => {
    try {
      if (remember) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ email, password }));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  return (
    <form
      action={action}
      onSubmit={handleSubmit}
      className="w-full space-y-5 rounded-2xl border border-white/30 bg-white/95 p-6 shadow-2xl backdrop-blur-md sm:p-7"
    >
      <div>
        <h2 className="text-xl font-bold text-slate-900">Sign in to your account</h2>
        <p className="mt-1 text-xs text-slate-500">
          Enter your mobile number (or email) and password to continue
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700">Mobile Number / Email</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            name="email"
            type="text"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="9876543210 or email"
            className="input pl-10"
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700">Password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="input pl-10"
            required
          />
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
        <input
          type="checkbox"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        <span>Remember me</span>
      </label>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          Wrong mobile number/email or password. Please try again.
        </div>
      )}

      <button type="submit" className="btn btn-primary w-full py-2.5">
        Sign in
      </button>
    </form>
  );
}
