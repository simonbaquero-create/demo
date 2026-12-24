import { AsyncLocalStorage } from "node:async_hooks";

/**
 * API keys the visitor typed in the browser, sent as headers. They live only for the duration of
 * their request: never stored or logged. Without them, the server's env keys are used.
 */
const store = new AsyncLocalStorage<{ anthropic?: string; crustdata?: string }>();

export function withUserKeys<C>(handler: (req: Request, ctx: C) => Promise<Response>) {
  return (req: Request, ctx: C) =>
    store.run(
      {
        anthropic: req.headers.get("x-anthropic-key")?.trim() || undefined,
        crustdata: req.headers.get("x-crustdata-key")?.trim() || undefined,
      },
      () => handler(req, ctx),
    );
}

export const crustdataKey = () => store.getStore()?.crustdata || process.env.CRUSTDATA_API_KEY;

/** Environment for the Agent SDK subprocess. undefined = inherit the server's. */
export function agentEnv() {
  const key = store.getStore()?.anthropic;
  return key ? { ...process.env, ANTHROPIC_API_KEY: key } : undefined;
}
