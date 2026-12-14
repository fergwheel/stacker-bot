// Locker: crates earned at match end, opened on the server, looks checked against what you own, seats carry looks.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { CRAFT_COST, CRATES, DEFAULT_LOOK, FRAGMENTS, KEPT, XP, ITEMS, LOOT, PASSES, THEMES, XP_PER_TIER, cleanCards, cleanLook, passFor, piecesOf, rollCrate, seasonOf, tierOf } from "../client/cosmetics.js";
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

// catches: a crate repeating an avatar item you own, ignoring its odds, dropping a pass exclusive, or a full
// collection crashing.
test("rollCrate: avatar items never repeat, deck pieces can, every quality follows its odds, no exclusives", () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const owned = new Set();
  for (let i = 0; i < 5000; i++) {
    const item = rollCrate("epic", owned, rand);
    assert.ok(item && ITEMS.has(item) && !ITEMS.get(item).exclusive, `roll ${i}: ${item}`);
    assert.ok(ITEMS.get(item).kind === "deck" || !owned.has(item), `repeat ${item}`);
    owned.add(item);
  }
  assert.ok(LOOT.every((it) => owned.has(it.id)), "everything is reachable");
  assert.equal(ITEMS.get(rollCrate("common", owned, rand)).kind, "deck", "with every avatar item owned, deck pieces still roll");
  for (const [tier, { odds }] of Object.entries(CRATES)) {
    const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (let i = 0; i < 20000; i++) counts[ITEMS.get(rollCrate(tier, new Set(), rand)).rarity]++;
    for (const [r, pct] of Object.entries(odds)) assert.ok(Math.abs(counts[r] / 200 - pct) < 1.5, `${tier} ${r}: ${counts[r] / 200}% vs ${pct}%`);
  }
});

// catches: the 1/4/4/13 piece rule broken for a theme rarity.
test("deck pieces: common 1, rare and epic one per suit, legendary one per rank", () => {
  const want = { common: 1, rare: 4, epic: 4, legendary: 13 };
  for (const [k, , rarity] of THEMES) assert.equal(piecesOf(k).length, want[rarity], k);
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
  // A deck is worn whole, and only when every piece is held.
  const pirates = new Set(piecesOf("pirates").map((it) => it.id));
  assert.deepEqual(cleanCards({ 0: "pirates" }, new Set(["deck:pirates:0", "deck:pirates:1", "deck:pirates:2"])), { 0: null, 1: null, 2: null, 3: null });
  assert.deepEqual(cleanCards({ 2: "pirates" }, pirates), { 0: "pirates", 1: "pirates", 2: "pirates", 3: "pirates" });
  assert.deepEqual(cleanCards({ 0: "space", 1: "pirates" }, pirates), { 0: "pirates", 1: "pirates", 2: "pirates", 3: "pirates" });
});

// catches: opening crates you don't have, unlocks lost on restart, or setLook accepting what you don't own.
test("openLocker: grant, open, wear; replayed from the file", () => {
  const file = tmp();
  let lk = openLocker(file);
  assert.equal(lk.open(PID, "common").error, "no crate to open");
  lk.grant(PID, "common");
  lk.grant(PID, "rare");
  const { item } = lk.open(PID, "common", () => 0.999);
  assert.equal(ITEMS.get(item).rarity, "legendary");
  assert.equal(lk.open(PID, "common").error, "no crate to open");
  lk = openLocker(file);
  const got = lk.get(PID);
  assert.deepEqual(got.crates, { common: 0, rare: 1, epic: 0, legendary: 0 });
  assert.deepEqual(got.owned, [item]);
  assert.equal(lk.lookOf(PID), null);
  lk.setLook(PID, { base: "custom", hat: "crown", eyes: "wink" }, {});
  assert.equal(lk.lookOf(PID).hat, item === "hat:crown" ? "crown" : "none");
  assert.equal(lk.lookOf(PID).eyes, "dots", "wink is a crate item");
  assert.equal(openLocker(file).lookOf(PID).base, "custom");
});

// catches: no crate for the winner, crates for bots or for losing seats, crates in a scenario, or seats not
// showing the look their player picked.
test("server: daily crate on the day's first locker ask; match winner gets a crate, the look shows on the seat, openCrate unlocks", async () => {
  const s = await boot({ resultsFile: tmp(), rankedBots: { greedy: "stackerbot v0.1" }, crateRandom: () => 0 }); // every drop rolls Common
  const h = await client(s);
  h.autoplay();
  await h.ask({ type: "rename", pid: PID, name: "Locky" }, "profile");
  const empty = await h.ask({ type: "locker", pid: PID }, "locker");
  assert.equal(empty.daily, "common", "the day's first ask brings the daily crate");
  assert.deepEqual(empty.crates, { common: 1, rare: 0, epic: 0, legendary: 0 });
  assert.equal(empty.picked, false);
  assert.equal((await h.ask({ type: "setLook", pid: PID, look: { base: "custom", eyes: "happy", outfit: "redtee" } }, "locker")).daily, undefined);
  h.send({ type: "create", name: "Locky", pid: PID, numPlayers: 3, target: 3 }); // 2+ hands: the popup total covers them all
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
  const tier = better === 0 ? "common" : null; // only first place gets a crate
  assert.deepEqual(over.crates ?? [], tier ? [{ seat: 0, tier }] : []);
  const after = await h.ask({ type: "locker", pid: PID }, "locker");
  assert.equal(after.daily, undefined, "one daily crate a day");
  assert.equal(after.crates.common, tier ? 2 : 1);
  // XP: every hand, a placing bonus at match end, and the day's first win.
  const hands = h.msgs.filter((m) => m.type === "handOver").length, place = better;
  const bonus = XP.place[place] + (place === 0 ? XP.firstWin : 0);
  assert.equal(after.pass.xp, hands * XP.hand + bonus, `${hands} hands, place ${place}`);
  assert.deepEqual(over.xp, [{ seat: 0, xp: XP.hand + bonus, matchXp: hands * XP.hand + bonus, ...(place === 0 ? { firstWin: true } : {}) }]);
  assert.ok(h.msgs.filter((m) => m.type === "handOver" && m.matchWinner === null).every((m) => !("matchXp" in m.xp[0])), "matchXp only at match end");
  if (tier) {
    const opened = await h.ask({ type: "openCrate", pid: PID, tier }, "locker");
    assert.ok(ITEMS.has(opened.opened.item));
    assert.deepEqual(opened.owned.filter((id) => !KEPT.has(id)), [opened.opened.item]); // a Season 1 account also keeps KEPT
  }
  assert.equal((await h.ask({ type: "openCrate", pid: PID, tier: "rare" }, "locker")).message, "no crate to open");
  assert.equal((await h.ask({ type: "claimTier", pid: PID, tier: 1 }, "locker")).message, "not reached yet");
  assert.equal((await h.ask({ type: "craft", pid: PID, item: "deck:pirates:0" }, "locker")).message, "not enough fragments");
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
      for (let r = 8; r <= 12; r++) for (let su = 0; su < 4; su++) { const s = themedCenter(it.key, r, su); assert.ok(s.length > 200 && !bad(s), `${it.id} rank ${r} suit ${su}`); }
    }
  }
});

// catches: a seat showing card sets its player doesn't own, or an empty set list sent as if worn.
test("cardsOf: a seat's worn deck, only a complete one, null when none", async () => {
  const { writeFileSync } = await import("node:fs");
  const file = tmp();
  // An old PR 6 log: "win" crates and a per-suit set.
  const lines = [0, 1, 2, 3].flatMap((s) => [{ type: "crate", id: PID, tier: "win" }, { type: "open", id: PID, tier: "win", item: `deck:spooky:${s}` }]);
  writeFileSync(file, lines.slice(0, 2).map((l) => JSON.stringify(l)).join("\n") + "\n");
  let lk = openLocker(file);
  assert.equal(lk.cardsOf(PID), null);
  lk.setLook(PID, { base: "plain" }, { 0: "spooky" });
  assert.equal(lk.cardsOf(PID), null, "one piece of four is not a deck");
  writeFileSync(file, lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  lk = openLocker(file);
  lk.setLook(PID, { base: "plain" }, { 0: "spooky", 3: "space" });
  assert.deepEqual(lk.cardsOf(PID), { 0: "spooky", 1: "spooky", 2: "spooky", 3: "spooky" });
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
  assert.deepEqual(lk.get("someone-123").crates, { common: 0, rare: 0, epic: 0, legendary: 0 });
  assert.deepEqual(openLocker(file).get("someone-123").crates, { common: 0, rare: 0, epic: 0, legendary: 0 }); // nothing was written
});

// catches: a repeat deck piece giving nothing, crafting without the fragments or of something owned, or fragments
// lost on restart.
test("fragments: a repeat deck piece gives fragments, fragments craft a missing piece, replayed", () => {
  const file = tmp();
  let lk = openLocker(file);
  const piece = "deck:pirates:0", need = CRAFT_COST.rare / FRAGMENTS.rare;
  for (let i = 0; i <= need; i++) {
    lk.grant(PID, "common");
    // rand picks rarity then item: 0.75 lands in rare (70..94), then the first rare item in LOOT order.
    const rares = LOOT.filter((it) => it.rarity === "rare");
    const k = rares.findIndex((it) => it.id === piece);
    let n = 0;
    const r = lk.open(PID, "common", () => (n++ === 0 ? 0.75 : (k + 0.5) / rares.length));
    assert.equal(r.item, piece);
    assert.equal(r.frags, i === 0 ? 0 : FRAGMENTS.rare, `open ${i}`);
  }
  assert.equal(lk.get(PID).frags, need * FRAGMENTS.rare);
  assert.equal(lk.craft(PID, piece).error, "already yours");
  assert.equal(lk.craft(PID, "hat:crown").error, "not a deck piece");
  assert.deepEqual(lk.craft(PID, "deck:pirates:1"), { item: "deck:pirates:1" });
  assert.equal(lk.craft(PID, "deck:pirates:2").error, "not enough fragments");
  lk = openLocker(file);
  assert.equal(lk.get(PID).frags, need * FRAGMENTS.rare - CRAFT_COST.rare);
  assert.ok(lk.get(PID).owned.includes("deck:pirates:1"));
});

// catches: claiming a tier before its XP, twice, or past the track; XP or claims lost on restart; seasons that are
// not calendar months in Pacific time.
test("season pass: XP reaches tiers, each tier claims once, past the track a Common crate repeats", () => {
  assert.equal(seasonOf(Date.parse("2026-12-31T23:30:00-08:00")), "2026-12");
  assert.equal(seasonOf(Date.parse("2027-01-01T00:30:00-08:00")), "2027-01");
  assert.equal(passFor("2026-12").tiers.length, 15);
  assert.equal(passFor("2027-02").tiers.length, 30);
  for (const [season, { tiers }] of Object.entries(PASSES)) for (const t of tiers) assert.ok(t.item ? ITEMS.has(t.item) : CRATES[t.crate], `${season}: ${JSON.stringify(t)}`);
  assert.equal(ITEMS.get("hat:frostcrown").exclusive, "2026-12");
  const file = tmp(), S = "2026-12";
  let lk = openLocker(file);
  assert.equal(lk.claim(PID, S, 1).error, "not reached yet");
  lk.addXp(PID, S, XP_PER_TIER * 2);
  assert.deepEqual(lk.claim(PID, S, 1), { crate: "common" });
  assert.equal(lk.claim(PID, S, 1).error, "already claimed");
  assert.deepEqual(lk.claim(PID, S, 2), { item: "hat:party", frags: 0 });
  assert.equal(lk.claim(PID, S, 3).error, "not reached yet");
  assert.equal(lk.claim(PID, S, 0).error, "no such tier");
  assert.equal(lk.claim(PID, S, "1").error, "no such tier");
  assert.equal(tierOf(S, 16).xp, 15 * XP_PER_TIER + 2 * XP_PER_TIER);
  lk = openLocker(file);
  const g = lk.get(PID, S);
  assert.deepEqual(g.pass, { season: S, xp: XP_PER_TIER * 2, claimed: [1, 2] });
  assert.equal(g.crates.common, 1);
  assert.ok(g.owned.includes("hat:party"));
  assert.equal(lk.get(PID, "2027-01").pass.xp, 0, "XP stays in its season");
  lk.addXp(PID, S, 100, { firstWin: "2026-12-13" });
  assert.ok(lk.firstWinDone(PID, "2026-12-13"));
  assert.ok(!openLocker(file).firstWinDone(PID, "2026-12-14"));
  assert.ok(openLocker(file).firstWinDone(PID, "2026-12-13"));
});

// catches: the crate note only linking to #locker (you stay seated at the finished table) and the Locker showing
// the crate counts fetched at connect (a crate just won shows ×0).
test("crate note leaves the finished table; opening #locker refetches the locker", () => {
  const app = readFileSync(new URL("../client/app.js", import.meta.url), "utf8");
  assert.match(app, /crateNote\(crate\.tier, undefined, \(\) => \(S\.joined \? leaveTable\("locker"\)/);
  assert.match(app, /if \(route\(\)\.locker\) fetchLocker\(\);/);
});

// catches: Season 1 accounts losing what was free before the Locker, newcomers getting it free, or the free phrases
// being locked. The clock starts in December (server season 2, shown as Season 1) and moves past the Jan 1 rollover.
test("kept items: an account named in Season 1 keeps the old scenes and phrases; one named after unlocks them", async () => {
  let t = Date.parse("2026-12-20T12:00:00-08:00");
  const s = await boot({ resultsFile: tmp(), now: () => t });
  const c = await client(s);
  const OLD = "old-account-pid1", NEW = "new-account-pid1";
  assert.equal((await c.ask({ type: "rename", pid: OLD, name: "Oldtimer" }, "profile")).type, "profile");
  t = Date.parse("2027-01-02T12:00:00-08:00");
  assert.equal((await c.ask({ type: "rename", pid: NEW, name: "Newcomer" }, "profile")).type, "profile");
  const oldOwns = (await c.ask({ type: "locker", pid: OLD }, "locker")).owned, newOwns = (await c.ask({ type: "locker", pid: NEW }, "locker")).owned;
  for (const id of KEPT) assert.ok(oldOwns.includes(id) && !newOwns.includes(id), id);
  assert.equal((await c.ask({ type: "setLook", pid: OLD, bg: "rooftop" }, "locker")).bg, "rooftop");
  assert.equal((await c.ask({ type: "setLook", pid: NEW, bg: "rooftop" }, "locker")).bg, "patio");
  // Free phrases need no unlock; the kept ones are crate loot for newcomers.
  for (const p of ["Keep it calm", "Lay it down", "not calm enough"]) assert.equal(ITEMS.get(`emote:${p}`).rarity, "free", p);
  for (const id of KEPT) assert.ok(LOOT.some((it) => it.id === id), id);
  c.close();
});
