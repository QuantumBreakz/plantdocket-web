import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowed, routeFor, signCaller } from "../../src/server/caller.ts";

// Shared vector: plantdocket-backend tests/library-access.test.ts asserts the same string.
test("signed caller matches the backend wire format", () => {
  const h = signCaller("web", "test-vector-key-0123456789abcdefghij", "5a10f652-92e5-4132-9234-25d41dd6647a", 1_700_000_000_000);
  assert.equal(h, "v1.web.5a10f652-92e5-4132-9234-25d41dd6647a.1700000030.CzabSrPetwwgySAAYysnAY7xn_5AeJh5NvOisguxuEA");
});

test("only allowlisted routes are forwarded", () => {
  const ws = "fd7328a3-2e27-41a5-a8db-1d636ab9bfa8";
  assert.ok(isAllowed("GET", "/v1/me"));
  assert.ok(isAllowed("PUT", `/v1/workspaces/${ws}/members/${ws}`));
  assert.ok(!isAllowed("POST", "/v1/me"));
  assert.ok(!isAllowed("GET", "/internal/v1/auth/login"));
  assert.ok(!isAllowed("GET", "/v1/me/../internal"));
  assert.ok(!isAllowed("PUT", `/v1/workspaces/${ws}/members/${ws}/extra`));
});

test("upload routes go to Transfer, everything else to Library", () => {
  const id = "fd7328a3-2e27-41a5-a8db-1d636ab9bfa8";
  assert.equal(routeFor("POST", `/v1/workspaces/${id}/uploads`), "transfer");
  assert.equal(routeFor("POST", `/v1/uploads/${id}/parts:sign`), "transfer");
  assert.equal(routeFor("POST", `/v1/uploads/${id}:complete`), "transfer");
  assert.equal(routeFor("GET", `/v1/uploads/${id}`), "transfer");
  assert.equal(routeFor("DELETE", `/v1/uploads/${id}`), "transfer");
  assert.equal(routeFor("POST", `/v1/files/${id}/downloads`), "transfer");
  assert.equal(routeFor("GET", `/v1/files/${id}/downloads`), null);
  assert.equal(routeFor("GET", "/v1/me"), "library");
  assert.equal(routeFor("POST", `/v1/uploads/${id}:abort`), null);
  assert.equal(routeFor("GET", `/v1/uploads/not-a-uuid`), null);
});
