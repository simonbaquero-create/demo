import { NextResponse, type NextRequest } from "next/server";

/**
 * Optional password gate for hosted copies. When APP_PASSWORD is set, every page and API call needs it
 * (browser sign-in box; user name can be anything). Without it the app is open, which is fine on localhost.
 */
export function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();
  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    try {
      const given = atob(header.slice(6)).split(":").slice(1).join(":");
      if (given === password) return NextResponse.next();
    } catch {
      /* fall through to the prompt */
    }
  }
  return new NextResponse("Password required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Research Desk"' } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
