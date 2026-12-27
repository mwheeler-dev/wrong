import { test } from "node:test";
import assert from "node:assert/strict";
import { authHref, authReturnPath } from "../src/lib/auth-return";
import { publicUsername, isValidUsername } from "../src/lib/usernames";
import { shouldCheckHistoricalBoard } from "../src/lib/board-momentum";
import { crowdSummary } from "../src/lib/crowd";

test("auth switching serializes exactly one return parameter, preserving challenge and league intent", () => {
  for (const path of ["/play", "/friends", "/play?question=abc123", "/leagues?mode=duos&season=2026-12&view=create", "/leagues?mode=squads&season=2026-12&size=5&view=create", "/invite/token"]) {
    for (const mode of ["login", "signup"] as const) {
      const url = new URL(authHref(mode, path), "https://wrong.invalid");
      assert.equal(url.pathname, "/" + mode);
      assert.deepEqual(url.searchParams.getAll("next"), [path]);
      assert.equal(authReturnPath(url.searchParams.get("next")), path);
    }
  }
});
test("legacy duplicated redirects are repaired and foreign redirects are rejected", () => {
  assert.equal(authReturnPath("/friends?next=/friends"), "/friends");
  assert.equal(authReturnPath("/play?question=abc?next=%2Fplay%3Fquestion%3Dabc"), "/play?question=abc");
  for (const path of ["https://evil.test", "//evil.test", "/\\evil.test", "/login", "/signup", "/\n/evil.test"]) assert.equal(authReturnPath(path), "/play");
  assert.equal(authReturnPath(undefined), "/play");
});
test("legacy player handles are stable, compact and do not expose raw database IDs", () => {
  const legacy = { id: "cmp0n11s9000213i193sijuha", username: null };
  const display = publicUsername(legacy);
  assert.equal(display, publicUsername(legacy));
  assert.ok(isValidUsername(display));
  assert.ok(!display.includes(legacy.id));
  assert.notEqual(display, publicUsername({ id: "cmoxo67qe000514kp8y3o3i89", username: null }));
  assert.equal(publicUsername({ ...legacy, username: "actual_user" }), "actual_user");
});
test("only a default empty global board checks for historical standings", () => {
  assert.equal(shouldCheckHistoricalBoard("global", undefined, undefined, 0), true);
  assert.equal(shouldCheckHistoricalBoard("global", "week", undefined, 0), false);
  assert.equal(shouldCheckHistoricalBoard("global", undefined, undefined, 1), false);
  assert.equal(shouldCheckHistoricalBoard("friends", undefined, undefined, 0), false);
  assert.equal(shouldCheckHistoricalBoard("category", undefined, undefined, 0), false);
});
test("other-player crowd stats never invent a percentage for an empty set", () => {
  assert.deepEqual(crowdSummary([]), { yesPct: 0, noPct: 0, averageConfidence: 0, totalPredictions: 0 });
  assert.deepEqual(crowdSummary([{ answer: "NO", confidence: 70 }, { answer: "YES", confidence: 90 }]), { yesPct: 50, noPct: 50, averageConfidence: 80, totalPredictions: 2 });
});
