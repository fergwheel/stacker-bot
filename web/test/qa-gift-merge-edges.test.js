// Edge cases where the one-time gift meets the items-shaped crate open and the Pool floatie outfit (PR #7 remerge).
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

register("./qa-ui-hooks.mjs", import.meta.url);
const { LOOT, rollCrate, cleanLook } = await import("../client/cosmetics.js");
const { startServer } = await import("../server/index.js");

const G = { key: "g-merge", crates: ["common", "rare", "epic"], title: "T", message: "M" };
const tmp = () => path.join(mkdtempSync(path.join(tmpdir(), "giftmerge-")), "l.jsonl");
const servers = [];
const boot = async (lockerFile, crateRandom = () => 0) => { const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: null, lockerFile, crateRandom, gift: G }); servers.push(s); return s; };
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
const lines = (f) => readFileSync(f, "utf8").trim().split("\n").map((x) => JSON.parse(x));

// catches: the gift crates not opening through the items-shaped flow, or a restart handing opened gift crates back.
test("gift crates open as { tier, items[], frags }, are spent once, and a restart neither regifts nor restores them", async () => {
  const file = tmp(), pid = "gm-pid-0001";
  const s = await boot(file);
  const first = await ask(s, { type: "locker", pid });
  assert.equal(first.gift.key, undefined);
  assert.deepEqual(first.gift.crates, G.crates);
  const owned0 = new Set(first.owned);
  for (const tier of G.crates) {
    const r = await ask(s, { type: "openCrate", pid, tier });
    assert.equal(r.opened.tier, tier);
    assert.ok(Array.isArray(r.opened.items) && r.opened.items.length === 1, `${tier} gives one item`);
    assert.equal(typeof r.opened.frags, "number");
    assert.equal("item" in r.opened, false, "no old single-item field");
    assert.ok(r.owned.includes(r.opened.items[0]));
    assert.equal("gift" in r, false);
    assert.equal(r.crates[tier], tier === "common" ? 1 : 0, "rare and epic spent; common keeps the daily crate");
    assert.equal((await ask(s, { type: "openCrate", pid, tier: tier === "common" ? "common" : tier })).type, tier === "common" ? "locker" : "error");
  }
  const before = await ask(s, { type: "locker", pid });
  assert.equal("gift" in before, false);
  const s2 = await boot(file);
  const back = await ask(s2, { type: "locker", pid });
  assert.equal("gift" in back, false, "no regift after restart");
  assert.deepEqual(back.crates, before.crates);
  assert.deepEqual([...back.owned].sort(), [...before.owned].sort(), "opened items survive the restart");
  assert.ok(back.owned.length > owned0.size);
  assert.equal(lines(file).filter((x) => x.type === "crate" && x.gift === G.key).length, 3);
});

// catches: an older single-`item` open line on a gifted account breaking replay after the items-shape change.
test("replay: a legacy { item } open line and a new { items } line on a gifted pid both land; a gift line stays given", async () => {
  const file = tmp(), pid = "gm-pid-0002";
  const crate = (tier, gift) => JSON.stringify({ type: "crate", id: pid, tier, ...(gift ? { gift } : {}), t: 1 }) + "\n";
  writeFileSync(file, crate("rare", G.key) + crate("epic", G.key) + JSON.stringify({ type: "open", id: pid, tier: "rare", item: "hat:chef", frags: 0, t: 2 }) + "\n" + JSON.stringify({ type: "open", id: pid, tier: "epic", items: ["outfit:floatie"], t: 3 }) + "\n");
  const s = await boot(file);
  const r = await ask(s, { type: "locker", pid });
  assert.equal("gift" in r, false, "the gift line marks it given");
  assert.ok(r.owned.includes("hat:chef") && r.owned.includes("outfit:floatie"));
  assert.equal(r.crates.rare + r.crates.epic, 0);
});

// catches: Pool floatie missing from the loot, unreachable by a roll, or equip being refused/leaking when unowned.
test("Pool floatie: an epic loot item, rollable, ownable from a crate, equips only when owned, survives a restart", async () => {
  const f = LOOT.find((it) => it.id === "outfit:floatie");
  assert.equal(f?.rarity, "epic");
  const hit = new Set();
  for (let i = 0; i < 400; i++) { let n = 0; const rs = [i / 400, ...Array.from({ length: 6 }, (_, k) => ((i * 7 + k * 13) % 100) / 100)]; for (const it of rollCrate("epic", new Set(), () => rs[n++ % rs.length])) hit.add(it); }
  assert.ok(hit.has("outfit:floatie"), "an epic crate can roll the floatie");
  assert.equal(cleanLook({ base: "custom", outfit: "floatie" }, new Set()).outfit !== "floatie", true, "unowned: dropped");
  assert.equal(cleanLook({ base: "custom", outfit: "floatie" }, new Set(["outfit:floatie"])).outfit, "floatie");

  const file = tmp(), pid = "gm-pid-0003";
  writeFileSync(file, JSON.stringify({ type: "crate", id: pid, tier: "epic", t: 1 }) + "\n");
  const s = await boot(file, () => 0);
  const unowned = await ask(s, { type: "setLook", pid, look: { base: "custom", outfit: "floatie" } });
  assert.notEqual(unowned.look.outfit, "floatie", "unowned floatie not worn");
  writeFileSync(file, readFileSync(file, "utf8") + JSON.stringify({ type: "open", id: pid, tier: "epic", items: ["outfit:floatie"], t: 2 }) + "\n");
  const s2 = await boot(file);
  const eq = await ask(s2, { type: "setLook", pid, look: { base: "custom", outfit: "floatie" } });
  assert.equal(eq.look.outfit, "floatie");
  const s3 = await boot(file);
  assert.equal((await ask(s3, { type: "locker", pid })).look.outfit, "floatie", "worn floatie survives a restart");
});
