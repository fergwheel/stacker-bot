// Locker: crates earned at match end, opened on the server, looks checked against what you own, seats carry looks.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { CRATES, DEFAULT_LOOK, ITEMS, LOOT, cleanCards, cleanLook, rollCrate } from "../client/cosmetics.js";
import { PASS, legalActions } from "../engine/game.js";
import { startServer } from "../server/index.js";
import { openLocker } from "../server/locker.js";

const servers = [];
const tmp = () => path.join(mkdtempSync(path.join(tmpdir(), "locker-")), "r.jsonl");
const boot = async (o = {}) => { const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, ...o }); servers.push(s); return s; };
after(() => Promise.all(servers.map((s) => s.close())));
async function client(server) {
  const ws = new WebSocket(`ws://localhost:${server.port}/ws`);
  const msgs = [];
  ws.on("message", (d) => msgs.push(JSON.parse(d)));
  await new Promise((r) => ws.once("open", r));
  const c = { msgs, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
  c.ask = async (m, t) => {
    const from = msgs.length;
    c.send(m);
    for (let i = 0; i < 400; i++) {
      const hit = msgs.slice(from).find((x) => x.type === "error" || x.type === t);
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error("no reply " + JSON.stringify(m));
  };
  c.autoplay = () => ws.on("message", (d) => {
    const m = JSON.parse(d);
    if (m.type === "state" && m.turn === m.seat && !m.sweep) {
      const hands = m.cardsLeft.map(() => []);
      hands[m.seat] = m.hand;
      const [first] = legalActions({ hands, numDecks: m.numDecks, table: m.table, turn: m.turn, openingCard: m.openingCard });
      c.send({ type: "move", action: first === PASS ? PASS : first.cards });
    }
  });
  return c;
}
const PID = "locker-pid-0001";

// catches: a crate giving an item you already own, ignoring its odds, or a full collection crashing.
test("rollCrate: never repeats an owned item, follows the odds, null once everything is owned", () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const owned = new Set();
  for (let i = 0; i < LOOT.length; i++) {
    const item = rollCrate("win", owned, rand);
    assert.ok(item && !owned.has(item) && ITEMS.has(item), `roll ${i}: ${item}`);
    owned.add(item);
  }
  assert.equal(rollCrate("win", owned, rand), null);
  const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (let i = 0; i < 20000; i++) counts[ITEMS.get(rollCrate("second", new Set(), rand)).rarity]++;
  for (const [r, pct] of Object.entries(CRATES.second.odds)) assert.ok(Math.abs((counts[r] / 200) - pct) < 1.5, `${r}: ${counts[r] / 200}% vs ${pct}%`);
});

// catches: wearing locked parts, unknown keys reaching other players, or a hat on a skin that already has one.
test("cleanLook / cleanCards: unowned or unknown parts fall back, free parts always allowed", () => {
  assert.deepEqual(cleanLook(null), DEFAULT_LOOK);
  const l = cleanLook({ base: "custom", hat: "crown", eyes: "happy", skin: "gilded", hair: "<script>", outfit: "tux" }, new Set(["outfit:tux"]));
  assert.equal(l.base, "custom");
  assert.equal(l.hat, "none");
  assert.equal(l.eyes, "happy");
  assert.equal(l.skin, DEFAULT_LOOK.skin);
  assert.equal(l.hair, DEFAULT_LOOK.hair);
  assert.equal(l.outfit, "tux");
  assert.equal(cleanLook({ base: "vampire" }).base, "plain");
  assert.equal(cleanLook({ base: "vampire" }, new Set(["base:vampire"])).base, "vampire");
  assert.deepEqual(cleanCards({ 0: "pirates", 3: "space" }, new Set(["deck:pirates:0", "deck:space:2"])), { 0: "pirates", 1: null, 2: null, 3: null });
});

// catches: opening crates you don't have, unlocks lost on restart, or setLook accepting what you don't own.
test("openLocker: grant, open, wear; replayed from the file", () => {
  const file = tmp();
  let lk = openLocker(file);
  assert.equal(lk.open(PID, "win").error, "no crate to open");
  lk.grant(PID, "win");
  lk.grant(PID, "second");
  const { item } = lk.open(PID, "win", () => 0.999);
  assert.equal(ITEMS.get(item).rarity, "legendary");
  assert.equal(lk.open(PID, "win").error, "no crate to open");
  lk = openLocker(file);
  const got = lk.get(PID);
  assert.deepEqual(got.crates, { win: 0, second: 1 });
  assert.deepEqual(got.owned, [item]);
  assert.equal(lk.lookOf(PID), null);
  lk.setLook(PID, { base: "custom", hat: "crown", eyes: "wink" }, {});
  assert.equal(lk.lookOf(PID).hat, item === "hat:crown" ? "crown" : "none");
  assert.equal(lk.lookOf(PID).eyes, "dots", "wink is a crate item");
  assert.equal(openLocker(file).lookOf(PID).base, "custom");
});

// catches: no crate for the winner, crates for bots or for losing seats, crates in a scenario, or seats not
// showing the look their player picked.
test("server: match winner gets a winner's crate, the look shows on the seat, openCrate unlocks", async () => {
  const s = await boot({ resultsFile: tmp(), rankedBots: { greedy: "stackerbot v0.1" } });
  const h = await client(s);
  h.autoplay();
  await h.ask({ type: "rename", pid: PID, name: "Locky" }, "profile");
  const empty = await h.ask({ type: "locker", pid: PID }, "locker");
  assert.deepEqual(empty.crates, { win: 0, second: 0 });
  assert.equal(empty.picked, false);
  await h.ask({ type: "setLook", pid: PID, look: { base: "custom", eyes: "happy", outfit: "redtee" } }, "locker");
  h.send({ type: "create", name: "Locky", pid: PID, numPlayers: 3, target: 1 });
  for (let i = 0; i < 300 && !h.msgs.some((m) => m.type === "joined"); i++) await new Promise((r) => setTimeout(r, 10));
  h.send({ type: "setSeat", seat: 1, agent: "greedy" });
  h.send({ type: "setSeat", seat: 2, agent: "greedy" });
  const lobby = await h.ask({ type: "start" }, "lobby");
  assert.equal(lobby.seats[0].look.outfit, "redtee");
  assert.equal(lobby.seats[1].look, null);
  assert.equal(lobby.seats[0].deck, null, "no card sets worn");
  for (let i = 0; i < 2000 && !h.msgs.some((m) => m.type === "handOver" && m.matchWinner !== null); i++) {
    if (h.msgs.at(-1)?.type === "handOver") h.send({ type: "nextHand" });
    await new Promise((r) => setTimeout(r, 20));
  }
  const over = h.msgs.find((m) => m.type === "handOver" && m.matchWinner !== null);
  assert.ok(over, "match finished");
  const scores = over.scores, mine = scores[0], better = scores.filter((x) => x > mine).length;
  const tier = better === 0 ? "win" : better === 1 ? "second" : null;
  assert.deepEqual(over.crates ?? [], tier ? [{ seat: 0, tier }] : []);
  const after = await h.ask({ type: "locker", pid: PID }, "locker");
  assert.equal(after.crates.win + after.crates.second, tier ? 1 : 0);
  if (tier) {
    const opened = await h.ask({ type: "openCrate", pid: PID, tier }, "locker");
    assert.ok(ITEMS.has(opened.opened.item));
    assert.deepEqual(opened.owned, [opened.opened.item]);
  }
  assert.equal((await h.ask({ type: "openCrate", pid: PID, tier: "win" }, "locker")).message, "no crate to open");
  assert.equal((await h.ask({ type: "setLook", pid: PID, look: "x" }, "locker")).message, "bad look");
  h.close();
});

// catches: a catalog item with no drawing (an empty or "undefined" bust), or art that writes NaN into the SVG.
test("every catalog item draws: parts, skins with a hat and glasses, every card set rank and suit", async () => {
  const { avatarSvg, PART_DRAW, AVATARS } = await import("../client/avatars.js");
  const { themedCenter, ART } = await import("../client/card-art.js");
  const bad = (s) => /undefined|NaN|\[object/.test(s);
  for (const it of ITEMS.values()) {
    if (it.kind === "part") {
      const svg = avatarSvg({ ...DEFAULT_LOOK, base: "custom", [it.slot]: it.key });
      assert.ok(!bad(svg), it.id);
      if (PART_DRAW[it.slot]) assert.ok(PART_DRAW[it.slot][it.key], `no drawing for ${it.id}`);
    } else if (it.kind === "base" && it.key !== "custom") {
      assert.ok(AVATARS.some(([k]) => k === it.key), `no skin ${it.key}`);
      const svg = avatarSvg({ ...DEFAULT_LOOK, base: it.key, hat: "crown", glasses: "shades" });
      assert.ok(!bad(svg) && svg.includes("<g transform"), it.id);
    } else if (it.kind === "deck") {
      assert.ok(ART[it.key], `no art for ${it.key}`);
      for (let r = 8; r <= 12; r++) { const s = themedCenter(it.key, r, it.suit); assert.ok(s.length > 200 && !bad(s), `${it.id} rank ${r}`); }
    }
  }
});

// catches: a seat showing card sets its player doesn't own, or an empty set list sent as if worn.
test("cardsOf: a seat's worn card sets, only owned ones, null when none", async () => {
  const { writeFileSync } = await import("node:fs");
  const file = tmp();
  writeFileSync(file, JSON.stringify({ type: "crate", id: PID, tier: "win" }) + "\n" + JSON.stringify({ type: "open", id: PID, tier: "win", item: "deck:spooky:0" }) + "\n");
  const lk = openLocker(file);
  assert.equal(lk.cardsOf(PID), null);
  lk.setLook(PID, { base: "plain" }, { 0: "spooky", 3: "space" });
  assert.deepEqual(lk.cardsOf(PID), { 0: "spooky", 1: null, 2: null, 3: null });
  lk.setLook(PID, { base: "plain" }, {});
  assert.equal(lk.cardsOf(PID), null);
});

test("crate tiers that are only Object.prototype keys are refused and write nothing", () => {
  const file = tmp();
  const lk = openLocker(file);
  for (const tier of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
    assert.deepEqual(lk.open("someone-123", tier), { error: "no such crate" });
    assert.equal(lk.grant("someone-123", tier), false);
  }
  assert.deepEqual(lk.get("someone-123").crates, { win: 0, second: 0 });
  assert.deepEqual(openLocker(file).get("someone-123").crates, { win: 0, second: 0 }); // nothing was written
});

// catches: the crate note only linking to #locker (you stay seated at the finished table) and the Locker showing
// the crate counts fetched at connect (a crate just won shows ×0).
test("crate note leaves the finished table; opening #locker refetches the locker", () => {
  const app = readFileSync(new URL("../client/app.js", import.meta.url), "utf8");
  assert.match(app, /crateNote\(crate\.tier, \(\) => \(S\.joined \? leaveTable\("locker"\)/);
  assert.match(app, /if \(route\(\)\.locker\) fetchLocker\(\);/);
});
