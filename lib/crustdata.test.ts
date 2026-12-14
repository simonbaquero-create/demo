import { test } from "node:test";
import assert from "node:assert/strict";
import { hideConflicts, searchPeople, toExpertProfile } from "./crustdata";

test("profiles keep role data and drop names, links and contact details", () => {
  const p = toExpertProfile({
    crustdata_person_id: 42,
    fit: "strong",
    basic_profile: {
      current_title: "Plant Manager",
      headline: "Plant Manager | jane@acme.vn | https://acme.vn",
      location: { country: "Vietnam", city: "Ho Chi Minh City" },
      ...({ name: "Jane Doe", linkedin_profile_url: "https://linkedin.com/in/jane" } as object),
    },
    experience: { employment_details: { current: [{ title: "Plant Manager", name: "Acme Foods", start_date: "2019-03-01" }] } },
  });
  assert.equal(p.company, "Acme Foods");
  assert.equal(p.fit, "strong");
  const s = JSON.stringify(p);
  assert.ok(!s.includes("Jane") && !s.includes("http") && !s.includes("@"));
});

test("people at the client are hidden", () => {
  const base = { crustdata_id: "1", title: "", headline: "", country: "", city: "", current_since: null, fit: null, history: [] };
  const { kept, hidden } = hideConflicts([{ ...base, company: "Client Robotics GmbH" }, { ...base, company: "Other" }], ["Client Robotics"]);
  assert.equal(kept.length, 1);
  assert.equal(hidden, 1);
});

test("search sends the documented request and nothing else", async () => {
  process.env.CRUSTDATA_API_KEY = "test-key";
  let seen: { url: string; init: RequestInit } | null = null;
  const fake = (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return new Response(JSON.stringify({ profiles: [], total_count: 0 }), { status: 200 });
  }) as unknown as typeof fetch;
  await searchPeople("plant managers in Vietnam", { fetchImpl: fake });
  assert.equal(seen!.url, "https://api.crustdata.com/person/search");
  const h = seen!.init.headers as Record<string, string>;
  assert.equal(h["x-api-version"], "2025-11-01");
  assert.equal(h.authorization, "Bearer test-key");
  const body = JSON.parse(String(seen!.init.body));
  assert.deepEqual(body.search, { query: "plant managers in Vietnam", mode: "semantic" });
  assert.equal(body.limit, 50);
  assert.deepEqual(body.fields, ["fit", "basic_profile"]); // the premium employment group is opt-in
  assert.equal(body.sorts, undefined); // semantic search must not send sorts
  delete process.env.CRUSTDATA_API_KEY;
});

test("company falls back to the headline when employment isn't requested", () => {
  const p = toExpertProfile({ basic_profile: { current_title: "Sales Director", headline: "Sales Director at Regional Automation Co | Cobots & AMRs" } });
  assert.equal(p.company, "Regional Automation Co");
});

test("work history: current roles first, then past, with periods", () => {
  const p = toExpertProfile({
    experience: {
      employment_details: {
        current: [{ title: "Ortho-k Product Manager", name: "Lens Maker KK", start_date: "2021-04-01" }],
        past: [{ title: "Sales Rep", name: "Contact Lens Co", start_date: "2015-01-01", end_date: "2021-03-01" }, { title: "Optometrist", name: "Eye Clinic" }],
      },
    },
  });
  assert.deepEqual(p.history.map((r) => [r.title, r.period, r.current]), [
    ["Ortho-k Product Manager", "2021–now", true],
    ["Sales Rep", "2015–2021", false],
    ["Optometrist", "", false],
  ]);
});
