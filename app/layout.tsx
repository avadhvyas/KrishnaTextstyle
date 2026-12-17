import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Krishan Texstyle",
  description: "Krishan Texstyle Attendance Management System",
  icons: {
    icon: "/images/logo.jpg",
  },
};

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="light">
      <body className="bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
