// Edge cases of the one-time gift: bad pids, other locker messages, simultaneous asks, a new gift key, the file lines.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { startServer } from "../server/index.js";

const servers = [];
const G1 = { key: "g1", crates: ["common", "rare", "epic"], title: "T", message: "M" };
const boot = async (lockerFile, gift = G1) => { const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: null, lockerFile, crateRandom: () => 0, gift }); servers.push(s); return s; };
after(() => Promise.all(servers.map((s) => s.close())));
async function ask(server, m) {
  const ws = new WebSocket(`ws://localhost:${server.port}/ws`);
  await new Promise((r) => ws.once("open", r));
  const reply = new Promise((r) => ws.on("message", (d) => { const x = JSON.parse(d); if (x.type === "locker" || x.type === "error") r(x); }));
  ws.send(JSON.stringify(m));
  const x = await reply;
  ws.close();
  return x;
}
const total = (r) => Object.values(r.crates).reduce((a, b) => a + b, 0);
const tmp = () => path.join(mkdtempSync(path.join(tmpdir(), "giftedge-")), "lockers.jsonl");

test("gift edge: bad pids get an error and no gift; 8 and 64 chars are fine", async () => {
  const s = await boot(tmp());
  for (const pid of ["short", "1234567", "x".repeat(65), 12345678, null, undefined]) {
    const r = await ask(s, { type: "locker", pid });
    assert.equal(r.type, "error", `pid ${String(pid)}`);
  }
  assert.equal((await ask(s, { type: "locker", pid: "12345678" })).gift?.title, "T");
  assert.equal((await ask(s, { type: "locker", pid: "y".repeat(64) })).gift?.title, "T");
});

test("gift edge: setLook, craft, claimTier, profile as a first message never grant; the later locker ask does", async () => {
  const s = await boot(tmp());
  const pid = "edge-pid-0001";
  const l = await ask(s, { type: "setLook", pid, look: {} });
  assert.equal("gift" in l, false);
  assert.equal(total(l), 0, "setLook is not a locker ask: no daily, no gift");
  await ask(s, { type: "craft", pid, item: "nope" });
  await ask(s, { type: "claimTier", pid, tier: 1 });
  await ask(s, { type: "openCrate", pid, tier: "epic" });
  const r = await ask(s, { type: "locker", pid });
  assert.equal(r.gift.title, "T");
  assert.equal(total(r), 4, "3 gift crates + the daily");
});

test("gift edge: simultaneous first asks from one pid grant it once", async () => {
  const file = tmp();
  const s = await boot(file);
  const pid = "edge-pid-0002";
  const rs = await Promise.all([1, 2, 3, 4, 5].map(() => ask(s, { type: "locker", pid })));
  assert.equal(rs.filter((r) => r.gift).length, 1);
  assert.equal(total(await ask(s, { type: "locker", pid })), 4);
  const lines = readFileSync(file, "utf8").trim().split("\n").map((x) => JSON.parse(x));
  assert.equal(lines.filter((x) => x.gift === "g1").length, 3, "exactly three crate lines carry the gift key");
  assert.deepEqual(lines.filter((x) => x.gift).map((x) => x.tier).sort(), ["common", "epic", "rare"]);
});

test("gift edge: a different gift key later gives the crates again; the same key never does, even after restarts", async () => {
  const file = tmp();
  const pid = "edge-pid-0003";
  await ask(await boot(file), { type: "locker", pid });
  const again = await ask(await boot(file), { type: "locker", pid });
  assert.equal("gift" in again, false);
  const next = await ask(await boot(file, { ...G1, key: "g2", title: "Two" }), { type: "locker", pid });
  assert.equal(next.gift.title, "Two");
  assert.deepEqual(next.crates, { common: 3, rare: 2, epic: 2, legendary: 0 });
});

test("gift edge: opening a gift crate uses it up, a restart does not hand the gift back", async () => {
  const file = tmp();
  const pid = "edge-pid-0004";
  const s = await boot(file);
  await ask(s, { type: "locker", pid });
  const o = await ask(s, { type: "openCrate", pid, tier: "epic" });
  assert.equal(o.crates.epic, 0);
  assert.equal("gift" in o, false);
  const back = await ask(await boot(file), { type: "locker", pid });
  assert.equal("gift" in back, false);
  assert.equal(back.crates.epic, 0);
});
