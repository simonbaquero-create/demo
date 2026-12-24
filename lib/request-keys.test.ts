import { test } from "node:test";
import assert from "node:assert/strict";
import { agentEnv, crustdataKey, withUserKeys } from "./request-keys";

test("each request sees only its own keys, including inside a response stream", async () => {
  delete process.env.CRUSTDATA_API_KEY;
  const handler = withUserKeys(async (_req: Request, _ctx: null) => {
    const stream = new ReadableStream({
      async start(c) {
        await new Promise((r) => setTimeout(r, 5));
        c.enqueue(new TextEncoder().encode(`${agentEnv()?.ANTHROPIC_API_KEY ?? "-"} ${crustdataKey() ?? "-"}`));
        c.close();
      },
    });
    return new Response(stream);
  });
  const call = (headers: Record<string, string>) => handler(new Request("http://x", { headers }), null).then((r) => r.text());
  const out = await Promise.all([call({ "x-anthropic-key": "a", "x-crustdata-key": "c" }), call({ "x-anthropic-key": "b" }), call({})]);
  assert.deepEqual(out, ["a c", "b -", "- -"]);
});
