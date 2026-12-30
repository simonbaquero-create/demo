import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, validSession } from "@/lib/app-password";

/** Optional password gate for hosted copies. Without APP_PASSWORD the app is open, which is fine on localhost. */
export function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  const { pathname, search } = req.nextUrl;
  if (!password || pathname === "/login" || pathname === "/api/login") return NextResponse.next();
  if (validSession(req.cookies.get(SESSION_COOKIE)?.value, password)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "You've been signed out. Reload the page and enter the password." }, { status: 401 });
  const url = new URL("/login", req.url);
  if (pathname !== "/") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
