import { test } from "node:test";
import assert from "node:assert/strict";
import { DROP_ODDS, rollDrop } from "../client/cosmetics.js";

test("drop quality follows DROP_ODDS odds", () => {
  assert.equal(Object.values(DROP_ODDS).reduce((a, b) => a + b, 0), 100);
  assert.equal(rollDrop(() => 0), "common");
  assert.equal(rollDrop(() => 0.799), "common");
  assert.equal(rollDrop(() => 0.8), "rare");
  assert.equal(rollDrop(() => 0.95), "epic");
  assert.equal(rollDrop(() => 0.995), "legendary");
});

test("daily crate: one per day, remembered across a restart", async () => {
  const { openLocker } = await import("../server/locker.js");
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const file = mkdtempSync(tmpdir() + "/daily-") + "/locker.jsonl", id = "pid-daily-1";
  const lk = openLocker(file);
  assert.equal(lk.dailyDone(id, "2026-12-13"), false);
  lk.grant(id, "epic", 1, "2026-12-13");
  assert.equal(lk.dailyDone(id, "2026-12-13"), true);
  assert.equal(lk.dailyDone(id, "2026-12-14"), false);
  const again = openLocker(file);
  assert.equal(again.dailyDone(id, "2026-12-13"), true);
  assert.equal(again.get(id).crates.epic, 1);
});

test("a torn last line doesn't swallow the next write", async () => {
  const { openLocker } = await import("../server/locker.js");
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const file = mkdtempSync(tmpdir() + "/torn-") + "/locker.jsonl", id = "pid-torn-01";
  writeFileSync(file, '{"type":"crate","id":"pid-torn-01","tier":"rare","t":1}\n{"type":"cra');
  openLocker(file).grant(id, "epic", 2, "2026-12-13");
  const again = openLocker(file);
  assert.equal(again.get(id).crates.epic, 1);
  assert.equal(again.get(id).crates.rare, 1);
  assert.equal(again.dailyDone(id, "2026-12-13"), true);
});
