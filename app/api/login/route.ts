import { passwordMatches, safeNext, SESSION_COOKIE, sessionToken } from "@/lib/app-password";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const next = safeNext(form?.get("next"));
  const password = process.env.APP_PASSWORD;
  if (!password) return new Response(null, { status: 303, headers: { Location: next } });

  if (!passwordMatches(String(form?.get("password") ?? ""), password)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    return new Response(null, { status: 303, headers: { Location: `/login?error=1&next=${encodeURIComponent(next)}` } });
  }
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return new Response(null, {
    status: 303,
    headers: { Location: next, "Set-Cookie": `${SESSION_COOKIE}=${sessionToken(password)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}` },
  });
}
