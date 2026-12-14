import { test } from "node:test";
import assert from "node:assert/strict";
import { hideConflicts, toExpertProfile } from "./crustdata";

test("profiles keep role data and drop names and links", () => {
  const p = toExpertProfile({
    crustdata_person_id: 42,
    basic_profile: { current_title: "Plant Manager", location: { country: "Vietnam" }, ...({ name: "Jane Doe", linkedin_profile_url: "https://x" } as object) },
    experience: { employment_details: { current: [{ title: "Plant Manager", name: "Acme Foods", start_date: "2019-03-01" }], past: [] } },
  });
  assert.equal(p.title, "Plant Manager");
  assert.equal(p.company, "Acme Foods");
  assert.ok(!JSON.stringify(p).includes("Jane"));
  assert.ok(!JSON.stringify(p).includes("https"));
});

test("people at the client are hidden", () => {
  const base = { id: "1", title: "", country: "", current_since: null, past_roles: [], fit: null };
  const { kept, hidden } = hideConflicts([{ ...base, company: "Client Robotics GmbH" }, { ...base, company: "Other" }], ["Client Robotics"]);
  assert.equal(kept.length, 1);
  assert.equal(hidden, 1);
});
