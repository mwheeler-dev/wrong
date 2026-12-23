import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pair,
  matchups,
  seriesRecord,
  rankFor,
  safeReturn,
  seasonKey,
} from "../src/lib/social/rules";
import { SCENARIOS, selectScenario } from "../src/lib/social/personality";
const call = (questionId: string, score: number | null, at = 1) => ({
  questionId,
  score,
  answer: "YES",
  confidence: 90,
  createdAt: new Date(at),
  resolvedAt: score === null ? null : new Date(at + 100),
});
test("pair key is symmetric; redirects reject protocol-relative and backslash paths", () => {
  assert.deepEqual(pair("a", "z"), pair("z", "a"));
  for (const value of ["https://evil.test", "//evil.test", "/\\evil.test"])
    assert.equal(safeReturn(value), "/play");
  assert.equal(safeReturn("/invite/token"), "/invite/token");
});
test("matchups only include shared questions; unsettled calls cannot count as wins", () => {
  const m = matchups(
    [call("a", 90), call("b", null), call("c", -60)],
    [call("a", 60), call("b", 90), call("other", 90)]
  );
  assert.equal(m.length, 2);
  assert.equal(m[0].winner, "left");
  assert.equal(m[1].winner, null);
  assert.equal(m[1].pending, true);
});
test("series uses resolution order and draws do not advance wins or duplicate scores", () => {
  const m = matchups(
    [
      call("draw", 60),
      call("one", 90, 2),
      call("two", 90, 3),
      call("late", -90, 4),
    ],
    [
      call("draw", 60),
      call("one", 60, 2),
      call("two", -60, 3),
      call("late", 90, 4),
    ]
  );
  const r = seriesRecord(m, 3);
  assert.deepEqual([r.wins, r.losses, r.draws, r.complete], [2, 0, 1, true]);
  assert.equal(r.played.length, 3);
  assert.equal(seriesRecord(m, 3).wins, 2);
});
test("prestige gates protect tiny samples, population, calibration and breadth; ties share rank", () => {
  assert.equal(rankFor(2, 0, 100, 90, 0, 8), 0);
  assert.equal(rankFor(100, 0, 10, 90, 0, 8), 0);
  assert.equal(rankFor(100, 0, 100, 90, 30, 8), 0);
  assert.equal(rankFor(100, 0, 100, 90, 0, 8), 5);
  assert.equal(rankFor(100, 5, 100, 90, 0, 8), 3);
});
test("native editorial registry retains all 60 concepts plus 20 additions and five unique authored variants", () => {
  assert.ok(SCENARIOS.length >= 80);
  assert.equal(new Set(SCENARIOS.map((s) => s.name)).size, SCENARIOS.length);
  for (const s of SCENARIOS) {
    assert.equal(s.variants.length, 5);
    assert.equal(new Set(s.variants).size, 5);
  }
  assert.equal(selectScenario({}, 1, true), null);
  assert.equal(selectScenario({ 1: true }, 1, false), null);
  assert.equal(selectScenario({ 2: true }, 1, false)?.name, "Old Reliable");
  assert.equal(selectScenario({ 2: true }, 1, false, [2]), null);
});
test("monthly attribution uses UTC across year boundaries", () => {
  assert.equal(seasonKey(new Date("2027-01-01T00:00:00Z")), "2027-01");
  assert.equal(seasonKey(new Date("2026-12-31T23:59:59Z")), "2026-12");
});
test('every teasing scenario requires consent and every absent event remains ineligible',()=>{
 for(const scenario of SCENARIOS){assert.equal(selectScenario({[scenario.id]:false},1,true),null);if(scenario.negative)assert.equal(selectScenario({[scenario.id]:true},1,false),null);}
});
