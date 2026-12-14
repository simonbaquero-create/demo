import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

test("saves, lists and reads projects; rejects bad ids", async () => {
  process.env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "rd-"));
  const { projectStore } = await import("./projects");
  assert.deepEqual(await projectStore.list(), []);
  const p = await projectStore.create({
    title: "Test project",
    status: "intake_confirmed",
    language: "en",
    intake_transcript: [{ role: "user", text: "hello" }],
    brief: {
      request_verbatim: "hello", client_and_department: "Unconfirmed", background: "Unconfirmed", decision_to_make: "Unconfirmed",
      what_they_want_to_know: [], scope: "Unconfirmed", intent_and_context: "Unconfirmed", unconfirmed: [], other_notes: [],
      confirmed_by_client: "yes",
    },
  });
  assert.equal((await projectStore.list())[0].id, p.id);
  assert.equal((await projectStore.get(p.id))?.title, "Test project");
  await assert.rejects(projectStore.get("../../etc/passwd").then((r) => { if (r === null) throw new Error("rejected"); }));
});
