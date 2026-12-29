/**
 * Tiny client for a Redis-over-HTTP database (Upstash Redis, which Vercel offers under Storage).
 * Used when the app runs on a host without a persistent disk. Set either pair of variables:
 *   KV_REST_API_URL + KV_REST_API_TOKEN   (what Vercel adds when you connect Upstash Redis)
 *   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 */
const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

export const kvEnabled = Boolean(URL_ && TOKEN);

async function cmd<T>(args: (string | number)[]): Promise<T> {
  const res = await fetch(URL_!, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { result?: T; error?: string };
  if (!res.ok || body.error) throw new Error(`Redis ${args[0]} failed: ${body.error ?? res.status}`);
  return body.result as T;
}

export const kv = {
  get: (key: string) => cmd<string | null>(["GET", key]),
  set: (key: string, value: string) => cmd<string>(["SET", key, value]),
  sadd: (key: string, member: string) => cmd<number>(["SADD", key, member]),
  smembers: (key: string) => cmd<string[]>(["SMEMBERS", key]),
};
