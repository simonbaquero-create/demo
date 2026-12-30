import { safeNext } from "@/lib/app-password";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <main className="login">
      <form action="/api/login" method="post">
        <p className="brand">Arches</p>
        <h1>Research Desk</h1>
        <input type="hidden" name="next" value={safeNext(next)} />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus aria-describedby={error ? "login-error" : undefined} />
        {error ? <p id="login-error" className="login-error" role="alert">That password isn&apos;t right. Try again.</p> : null}
        <button type="submit" className="btn btn-accent">Continue</button>
      </form>
    </main>
  );
}
