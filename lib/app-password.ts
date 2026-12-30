import { createHmac, timingSafeEqual } from "node:crypto";

/** Password gate for hosted copies, on only when APP_PASSWORD is set. The cookie holds a value derived from the password, never the password. */
export const SESSION_COOKIE = "rd_session";

export const sessionToken = (password: string) => createHmac("sha256", password).update("research-desk-session-v1").digest("hex");

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const validSession = (cookie: string | undefined, password: string) => Boolean(cookie) && same(cookie!, sessionToken(password));
export const passwordMatches = (given: string, password: string) => same(sessionToken(given), sessionToken(password));

/** Only paths on this site, so the sign-in page can't be used to send people elsewhere. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  try {
    const u = new URL(next, "http://internal.invalid");
    return u.origin === "http://internal.invalid" && !u.pathname.startsWith("//") ? u.pathname + u.search : "/";
  } catch {
    return "/";
  }
}
