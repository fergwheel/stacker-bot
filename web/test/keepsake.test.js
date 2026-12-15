// A keepsake (startServer's keepsake option): its items go to the first pid holding its season name, once ever for
// anyone, kept across a restart; the reply carries chest. The item never comes from a crate.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { LOOT, rollCrate } from "../client/cosmetics.js";
import { startServer } from "../server/index.js";

const servers = [];
const KEEP = { key: "test-bug", name: "w", items: ["base:bug"], tier: "legendary", title: "For you", message: "a bug for my bug 😘" };
const boot = async (lockerFile) => { const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: null, lockerFile, keepsake: KEEP }); servers.push(s); return s; };
after(() => Promise.all(servers.map((s) => s.close())));
async function ask(server, m, want = "locker") {
  const ws = new WebSocket(`ws://localhost:${server.port}/ws`);
  await new Promise((r) => ws.once("open", r));
  const reply = new Promise((r) => ws.on("message", (d) => { const x = JSON.parse(d); if (x.type === want || x.type === "error") r(x); }));
  ws.send(JSON.stringify(m));
  const x = await reply;
  ws.close();
  return x;
}

test("keepsake: only the pid named w gets the bug, once, and a restart does not give it again", async () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "keep-")), "lockers.jsonl");
  const s = await boot(file);
  const W = "keep-pid-w001", X = "keep-pid-x001";
  await ask(s, { type: "rename", pid: X, name: "x" }, "profile");
  const x = await ask(s, { type: "locker", pid: X });
  assert.equal("chest" in x, false);
  assert.equal(x.owned.includes("base:bug"), false);
  const unnamed = await ask(s, { type: "locker", pid: W });
  assert.equal("chest" in unnamed, false, "no name yet, no chest");
  await ask(s, { type: "rename", pid: W, name: "W " }, "profile");
  const w = await ask(s, { type: "locker", pid: W });
  assert.deepEqual(w.chest, { title: KEEP.title, message: KEEP.message, tier: "legendary", items: ["base:bug"] });
  assert.ok(w.owned.includes("base:bug"));
  assert.equal("chest" in (await ask(s, { type: "locker", pid: W })), false, "only once");
  await ask(s, { type: "setLook", pid: W, look: { base: "bug" } });
  assert.equal((await ask(s, { type: "locker", pid: W })).look.base, "bug", "she can wear it");
  await ask(s, { type: "setLook", pid: X, look: { base: "bug" } });
  assert.equal((await ask(s, { type: "locker", pid: X })).look.base, "plain", "nobody else can");
  await s.close();
  const s2 = await boot(file);
  const again = await ask(s2, { type: "locker", pid: W });
  assert.equal("chest" in again, false);
  assert.ok(again.owned.includes("base:bug"), "kept across a restart");
});

test("keepsake: the bug is never crate loot", () => {
  assert.equal(LOOT.some((it) => it.id === "base:bug"), false);
  for (let i = 0; i < 200; i++) assert.notDeepEqual(rollCrate("legendary", new Set(), () => i / 200), ["base:bug"]);
});

test("keepsake: a list; burgerboy gets the milk bomb as a 'milk on them' chest, once", async () => {
  const MILK = { key: "test-milk", name: "burgerboy", items: ["bomb:milk"], tier: "legendary", title: "A gift for you", message: "milk on them" };
  const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: null, lockerFile: path.join(mkdtempSync(path.join(tmpdir(), "keep-")), "l.jsonl"), keepsake: [KEEP, MILK] });
  servers.push(s);
  const B = "keep-pid-b001";
  await ask(s, { type: "rename", pid: B, name: "BurgerBoy" }, "profile");
  const b = await ask(s, { type: "locker", pid: B });
  assert.deepEqual(b.chest, { title: "A gift for you", message: "milk on them", tier: "legendary", items: ["bomb:milk"] });
  assert.ok(b.owned.includes("bomb:milk"));
  assert.equal("chest" in (await ask(s, { type: "locker", pid: B })), false, "only once");
  await ask(s, { type: "setLook", pid: B, bomb: "milk" });
  assert.equal((await ask(s, { type: "locker", pid: B })).bomb, "milk", "he can use it");
});
