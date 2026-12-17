import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const s = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (all) => {
        all.forEach(c => req.cookies.set(c.name, c.value));
        res = NextResponse.next({ request: req });
        all.forEach(c => res.cookies.set(c.name, c.value, c.options));
      },
    },
  });
  const { data: { session } } = await s.auth.getSession();
  if (!session?.user && req.nextUrl.pathname !== "/login") return NextResponse.redirect(new URL("/login", req.url));
  return res;
}
export const config = {
  matcher: [
    "/((?!_next|favicon.ico|icon.jpg|images/|icons/|manifest.webmanifest|sw.js).*)",
  ],
};
