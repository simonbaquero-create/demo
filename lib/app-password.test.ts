import assert from "node:assert/strict";
import { test } from "node:test";
import { passwordMatches, safeNext, sessionToken, validSession } from "./app-password";

test("only the right password or its session cookie passes", () => {
  assert.ok(passwordMatches("secret", "secret"));
  assert.ok(!passwordMatches("nope", "secret"));
  assert.ok(!passwordMatches("", "secret"));
  assert.ok(validSession(sessionToken("secret"), "secret"));
  assert.ok(!validSession(sessionToken("old"), "secret")); // changing the password signs everyone out
  assert.ok(!validSession(undefined, "secret"));
});

test("after sign-in, only goes to pages on this site", () => {
  assert.equal(safeNext("/projects/1?draft=1"), "/projects/1?draft=1");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/.//evil.example", null, undefined]) assert.equal(safeNext(bad), "/");
});
