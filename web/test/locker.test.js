// Locker: crates and card packs earned at match end, opened on the server, looks and face cards checked against what
// you own, seats carry looks.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { AVATAR_LOOT, CARD_KEYS, CARD_LOOT, CRAFT_COST, CRATES, DEFAULT_LOOK, FRAGMENTS, ITEMS, KEPT, LOOT, PACK_SIZE, PASSES, THEMES, XP, XP_PER_TIER, canGive, cardId, cleanCards, cleanLook, passFor, rollCrate, seasonOf, suitCards, tierOf } from "../client/cosmetics.js";
import { PASS, legalActions } from "../engine/game.js";
import { startServer } from "../server/index.js";
import { openLocker } from "../server/locker.js";

register("./qa-ui-hooks.mjs", import.meta.url); // cards-svg.js imports "/engine/..." as the browser does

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

// catches: a crate giving an item you already own, a face card, a pass exclusive, ignoring its odds, or a full
// collection crashing.
test("rollCrate crates: avatar items, scenes and emotes only, never one you own, no exclusives, each quality's odds", () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const owned = new Set();
  for (let i = 0; i < AVATAR_LOOT.length; i++) {
    const got = rollCrate("epic", owned, rand);
    assert.equal(got.length, 1, `roll ${i}`);
    const [item] = got, it = ITEMS.get(item);
    assert.ok(it && !owned.has(item) && !it.exclusive, `roll ${i}: ${item}`);
    assert.notEqual(it.kind, "card", `a crate gave a face card: ${item}`);
    owned.add(item);
  }
  assert.ok(LOOT.filter((it) => it.kind !== "card").every((it) => owned.has(it.id)), "everything is reachable");
  assert.deepEqual(rollCrate("common", owned, rand), []);
  assert.equal(canGive("common", owned), false);
  for (const [tier, { odds, holds }] of Object.entries(CRATES)) {
    if (holds !== "avatar") continue;
    const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (let i = 0; i < 20000; i++) counts[ITEMS.get(rollCrate(tier, new Set(), rand)[0]).rarity]++;
    for (const [r, pct] of Object.entries(odds)) assert.ok(Math.abs(counts[r] / 200 - pct) < 1.5, `${tier} ${r}: ${counts[r] / 200}% vs ${pct}%`);
  }
});

// catches: card ids or rarities drifting from the contract the art lane draws against.
test("face cards: one item per theme, suit and rank, rarity by rank", () => {
  const cards = [...ITEMS.values()].filter((it) => it.kind === "card");
  assert.equal(cards.length, THEMES.length * 20);
  assert.deepEqual(CARD_KEYS.length, 20);
  for (const t of THEMES)
    for (let s = 0; s < 4; s++)
      for (const r of ["J", "Q", "K", "A", "2"]) {
        const it = ITEMS.get(`card:${t.key}:${s}:${r}`);
        assert.ok(it, `card:${t.key}:${s}:${r}`);
        assert.equal(it.rarity, { J: "common", Q: "rare", K: "rare", A: "epic", 2: "legendary" }[r]);
        assert.equal(it.ck, `${s}:${r}`);
        assert.ok(it.name && !/undefined/.test(it.name), it.name);
      }
  assert.ok(![...ITEMS.keys()].some((id) => id.startsWith("deck:")), "the old deck pieces are gone");
  assert.equal(CRATES.pack.holds, "cards");
});

// catches: a pack repeating a card, giving one you own, giving avatar items, or not following the odds.
test("rollCrate pack: 3 different new cards, the odds, what's left near a full set, [] when complete", () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const owned = new Set();
  let packs = 0;
  while (owned.size < CARD_LOOT.length) {
    const got = rollCrate("pack", owned, rand);
    const left = CARD_LOOT.length - owned.size;
    assert.equal(got.length, Math.min(PACK_SIZE, left), `pack ${packs}: ${left} left`);
    assert.equal(new Set(got).size, got.length, `pack ${packs} repeats a card: ${got}`);
    for (const id of got) {
      assert.equal(ITEMS.get(id)?.kind, "card", id);
      assert.ok(!owned.has(id), `pack ${packs} gave an owned card: ${id}`);
      owned.add(id);
    }
    packs++;
  }
  assert.deepEqual(rollCrate("pack", owned, rand), []);
  assert.equal(canGive("pack", owned), false);
  const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (let i = 0; i < 20000; i++) counts[ITEMS.get(rollCrate("pack", new Set(), rand)[0]).rarity]++;
  for (const [r, pct] of Object.entries(CRATES.pack.odds)) assert.ok(Math.abs(counts[r] / 200 - pct) < 1.5, `${r}: ${counts[r] / 200}% vs ${pct}%`);
  // A legendary roll is a 2.
  assert.equal(ITEMS.get(rollCrate("pack", new Set(), () => 0.999)[0]).rank, "2");
  assert.deepEqual(rollCrate("constructor", new Set()), []);
});

// catches: wearing locked parts or cards, unknown keys reaching other players, or the old per-suit shape surviving.
test("cleanLook / cleanCards: unowned or unknown parts fall back, free parts always allowed, old card shape dropped", () => {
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
  const none = { 0: null, 1: null, 2: null, 3: null };
  assert.deepEqual(cleanCards(null), none);
  // A suit wears a theme only once all five of its cards are yours.
  const diamonds = new Set(suitCards("cms", 2));
  assert.deepEqual(cleanCards({ 2: "cms" }, new Set([...diamonds].slice(0, 4))), none, "four of five is not enough");
  assert.deepEqual(cleanCards({ 2: "cms", 0: "cms", 1: "nope", 3: "constructor" }, diamonds), { ...none, 2: "cms" });
  // Older shapes: the per-card map and a whole-deck theme from deck pieces.
  assert.deepEqual(cleanCards({ "2:J": "cms", "2:Q": "cms" }, diamonds), none);
  assert.deepEqual(cleanCards({ 0: "pirates", 1: "pirates", 2: "pirates", 3: "pirates" }, new Set(["deck:pirates:0", "deck:pirates:1", "deck:pirates:2", "deck:pirates:3"])), none);
});

// catches: opening crates you don't have, unlocks lost on restart, setLook accepting what you don't own, or old
// lines (runner-up crates, per-suit sets, cards from a theme since taken out) turning into something.
test("openLocker: grant, open a crate and a pack, wear; replayed from the file", async () => {
  const { appendFileSync } = await import("node:fs");
  const file = tmp();
  appendFileSync(file, [{ type: "crate", id: PID, tier: "second" }, { type: "open", id: PID, tier: "win", item: "deck:spooky:0" }, { type: "crate", id: PID, tier: "pack" }, { type: "open", id: PID, tier: "pack", items: [...suitCards("cms", 2), "card:pirates:0:J"] }, { type: "open", id: PID, tier: "constructor", items: [] }].map((x) => JSON.stringify(x) + "\n").join(""));
  let lk = openLocker(file);
  assert.deepEqual(lk.get(PID).crates, { common: 0, rare: 0, epic: 0, legendary: 0, pack: 0 });
  assert.deepEqual(lk.get(PID).owned.sort(), suitCards("cms", 2).sort());
  assert.equal(lk.open(PID, "common").error, "no crate to open");
  assert.equal(lk.open(PID, "pack").error, "no card pack to open");
  assert.equal(lk.open(PID, "second").error, "no such crate");
  lk.grant(PID, "common");
  lk.grant(PID, "rare");
  lk.grant(PID, "pack");
  lk.grant(PID, "pack");
  assert.equal(lk.grant(PID, "second"), false);
  const { items: [item] } = lk.open(PID, "common", () => 0.999);
  assert.equal(ITEMS.get(item).rarity, "legendary");
  assert.notEqual(ITEMS.get(item).kind, "card");
  assert.equal(lk.open(PID, "common").error, "no crate to open");
  const { items: cards } = lk.open(PID, "pack");
  assert.equal(cards.length, PACK_SIZE);
  assert.ok(cards.every((id) => ITEMS.get(id).kind === "card"));
  lk = openLocker(file);
  const got = lk.get(PID);
  assert.deepEqual(got.crates, { common: 0, rare: 1, epic: 0, legendary: 0, pack: 1 });
  assert.deepEqual(got.owned.sort(), [...suitCards("cms", 2), item, ...cards].sort());
  assert.equal(lk.lookOf(PID), null);
  lk.setLook(PID, { base: "custom", hat: "crown", eyes: "wink" }, { 2: "cms", 0: "cms" });
  assert.equal(lk.lookOf(PID).hat, item === "hat:crown" ? "crown" : "none");
  assert.equal(lk.lookOf(PID).eyes, "dots", "wink is a crate item");
  assert.equal(openLocker(file).lookOf(PID).base, "custom");
  assert.deepEqual(openLocker(file).get(PID).cards, { 0: null, 1: null, 2: "cms", 3: null }, "only the complete suit");
});

// catches: a pack opened with nothing left to give being used up, or a crash.
test("openLocker: a pack with nothing left to give is kept", () => {
  const lk = openLocker(null);
  lk.grant(PID, "pack");
  const all = new Set(CARD_LOOT.map((it) => it.id));
  // Own every card: open packs until done (each gives up to 3).
  for (let i = 0; i < CARD_LOOT.length; i++) lk.grant(PID, "pack");
  let opened = 0;
  while (lk.get(PID).owned.length < all.size) { assert.ok(lk.open(PID, "pack").items.length); opened++; }
  const before = lk.get(PID).crates.pack;
  assert.deepEqual(lk.open(PID, "pack"), { items: [] });
  assert.equal(lk.get(PID).crates.pack, before, "not used up");
  assert.ok(opened >= Math.ceil(all.size / PACK_SIZE));
});

// catches: no crate for the winner, crates for bots or for losing seats, crates in a scenario, or seats not
// showing the look their player picked.
test("server: match winner gets a Common crate, the look shows on the seat, openCrate unlocks", async () => {
  const s = await boot({ resultsFile: tmp(), rankedBots: { greedy: "stackerbot v0.1" } });
  const h = await client(s);
  h.autoplay();
  await h.ask({ type: "rename", pid: PID, name: "Locky" }, "profile");
  const empty = await h.ask({ type: "locker", pid: PID }, "locker");
  assert.deepEqual(empty.crates, { common: 0, rare: 0, epic: 0, legendary: 0, pack: 0 });
  assert.deepEqual(empty.cards, { 0: null, 1: null, 2: null, 3: null });
  assert.equal(empty.picked, false);
  await h.ask({ type: "setLook", pid: PID, look: { base: "custom", eyes: "happy", outfit: "redtee" } }, "locker");
  h.send({ type: "create", name: "Locky", pid: PID, numPlayers: 3, target: 1 });
  for (let i = 0; i < 300 && !h.msgs.some((m) => m.type === "joined"); i++) await new Promise((r) => setTimeout(r, 10));
  h.send({ type: "setSeat", seat: 1, agent: "greedy" });
  h.send({ type: "setSeat", seat: 2, agent: "greedy" });
  const lobby = await h.ask({ type: "start" }, "lobby");
  assert.equal(lobby.seats[0].look.outfit, "redtee");
  assert.equal(lobby.seats[1].look, null);
  assert.equal(lobby.seats[0].deck, null, "no face cards worn");
  for (let i = 0; i < 2000 && !h.msgs.some((m) => m.type === "handOver" && m.matchWinner !== null); i++) {
    if (h.msgs.at(-1)?.type === "handOver") h.send({ type: "nextHand" });
    await new Promise((r) => setTimeout(r, 20));
  }
  const over = h.msgs.find((m) => m.type === "handOver" && m.matchWinner !== null);
  assert.ok(over, "match finished");
  const scores = over.scores, mine = scores[0], better = scores.filter((x) => x > mine).length;
  const tier = better === 0 ? "common" : better === 1 ? "pack" : null;
  assert.deepEqual(over.crates ?? [], tier ? [{ seat: 0, tier }] : []);
  const after = await h.ask({ type: "locker", pid: PID }, "locker");
  assert.equal(after.crates.common + after.crates.pack, tier ? 1 : 0);
  // XP: every hand, a placing bonus at match end, and the day's first win.
  const hands = h.msgs.filter((m) => m.type === "handOver").length, place = better;
  const bonus = XP.place[place] + (place === 0 ? XP.firstWin : 0);
  assert.equal(after.pass.xp, hands * XP.hand + bonus, `${hands} hands, place ${place}`);
  assert.deepEqual(over.xp, [{ seat: 0, xp: XP.hand + bonus, ...(place === 0 ? { firstWin: true } : {}) }]);
  if (tier) {
    const opened = await h.ask({ type: "openCrate", pid: PID, tier }, "locker");
    assert.equal(opened.opened.tier, tier);
    assert.equal(opened.opened.items.length, tier === "pack" ? PACK_SIZE : 1);
    assert.ok(opened.opened.items.every((id) => ITEMS.has(id) && (ITEMS.get(id).kind === "card") === (tier === "pack")));
    assert.deepEqual(opened.owned.filter((id) => !KEPT.has(id)).sort(), [...opened.opened.items].sort()); // a Season 1 account also keeps KEPT
  }
  assert.equal((await h.ask({ type: "openCrate", pid: PID, tier: "common" }, "locker")).message, "no crate to open");
  assert.equal((await h.ask({ type: "openCrate", pid: PID, tier: "constructor" }, "locker")).message, "no such crate");
  assert.equal((await h.ask({ type: "claimTier", pid: PID, tier: 1 }, "locker")).message, "not reached yet");
  assert.equal((await h.ask({ type: "craft", pid: PID, item: cardId("cms", "2:2") }, "locker")).message, "not enough fragments");
  assert.equal((await h.ask({ type: "setLook", pid: PID, look: "x" }, "locker")).message, "bad look");
  h.close();
});

// catches: second place getting a crate instead of a card pack, or both places getting the same thing.
test("server: three people at one table, first gets a Common crate and second a card pack", async () => {
  const s = await boot({ resultsFile: tmp() });
  const pids = ["locker-trio-0001", "locker-trio-0002", "locker-trio-0003"];
  const cs = [];
  for (const [i, pid] of pids.entries()) {
    const c = await client(s);
    c.autoplay();
    await c.ask({ type: "rename", pid, name: `Trio${i}` }, "profile");
    cs.push(c);
  }
  const joined = await cs[0].ask({ type: "create", name: "Trio0", pid: pids[0], numPlayers: 3, target: 1 }, "joined");
  for (const i of [1, 2]) await cs[i].ask({ type: "join", code: joined.code, name: `Trio${i}`, pid: pids[i] }, "joined");
  cs[0].send({ type: "start" });
  let over;
  for (let i = 0; i < 1500 && !(over = cs[0].msgs.find((m) => m.type === "handOver" && m.matchWinner !== null)); i++) await new Promise((r) => setTimeout(r, 20));
  assert.ok(over, "match finished");
  const order = [0, 1, 2].sort((a, b) => over.scores[b] - over.scores[a]);
  assert.ok(over.scores[order[0]] > over.scores[order[1]] && over.scores[order[1]] > over.scores[order[2]], `no ties: ${over.scores}`);
  assert.deepEqual([...over.crates].sort((a, b) => a.seat - b.seat), [{ seat: order[0], tier: "common" }, { seat: order[1], tier: "pack" }].sort((a, b) => a.seat - b.seat));
  const lk = await cs[order[1]].ask({ type: "locker", pid: pids[order[1]] }, "locker");
  assert.deepEqual(lk.crates, { common: 0, rare: 0, epic: 0, legendary: 0, pack: 1 });
  for (const c of cs) c.close();
});

// catches: a catalog item with no drawing (an empty or "undefined" bust), or art that writes NaN into the SVG.
test("every catalog item draws: parts, skins with a hat and glasses, every card set rank and suit", async () => {
  const { avatarSvg, PART_DRAW, AVATARS } = await import("../client/avatars.js");
  const { themedCenter, ART } = await import("../client/card-art.js");
  const { cardSvg } = await import("../client/cards-svg.js");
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
    } else if (it.kind === "card") {
      // Art comes card by card: a card with none yet ("" from themedCenter) draws the classic face; one with art
      // must draw it whole.
      const r = { J: 8, Q: 9, K: 10, A: 11, 2: 12 }[it.rank], id = r * 8 + it.suit * 2 + 1;
      const svg = cardSvg(id, { themes: { [it.suit]: it.theme } }), s = themedCenter(it.theme, r, it.suit);
      assert.ok(!bad(svg) && !bad(s), it.id);
      if (s) { assert.ok(s.length > 200, it.id); assert.match(svg, /class="card [^"]*themed/, it.id); }
      else assert.match(svg, r <= 10 ? /class="face"/ : /class="pip"/, `${it.id}: no art, so the classic face`);
    }
  }
});

// catches: a seat showing a suit its player hasn't completed, old deck pieces still dressing a seat, or an
// all-classic map sent as if worn.
test("cardsOf: a seat's worn suits, only complete ones, null when none", async () => {
  const { writeFileSync } = await import("node:fs");
  const file = tmp();
  // An old PR 6 log ("win" crates and a per-suit set) and a pack with all five substances spades and one cms heart.
  const lines = [{ type: "crate", id: PID, tier: "win" }, { type: "open", id: PID, tier: "win", item: "deck:spooky:0" },
    { type: "crate", id: PID, tier: "pack" }, { type: "open", id: PID, tier: "pack", items: [...suitCards("substances", 0), "card:cms:3:J"] }];
  writeFileSync(file, lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  const lk = openLocker(file);
  assert.equal(lk.cardsOf(PID), null);
  lk.setLook(PID, { base: "plain" }, { 0: "spooky" });
  assert.equal(lk.cardsOf(PID), null, "an old deck piece is not a face card");
  lk.setLook(PID, { base: "plain" }, { 0: "substances", 1: "substances", 3: "cms" });
  assert.deepEqual(lk.cardsOf(PID), { 0: "substances", 1: null, 2: null, 3: null });
  lk.setLook(PID, { base: "plain" }, {});
  assert.equal(lk.cardsOf(PID), null);
});

// catches: a theme with no art yet drawing an empty middle instead of the classic face.
test("cardSvg: per-suit themes; a theme without art draws the classic face", async () => {
  const { cardSvg } = await import("../client/cards-svg.js");
  const kSpades = 10 * 8 + 1, kHearts = 10 * 8 + 3 * 2 + 1;
  assert.match(cardSvg(kHearts, { themes: { 3: "substances" } }), /class="card [^"]*themed[^"]*"[\s\S]*art-substances/);
  assert.doesNotMatch(cardSvg(kSpades, { themes: { 3: "substances" } }), /themed/, "only the hearts are themed");
  // every catalog theme has art now (cms included), so an unknown key stands in for one without
  const noArt = cardSvg(kSpades, { themes: { 0: "no-such-theme" } });
  assert.doesNotMatch(noArt, /themed|class="art/);
  assert.match(noArt, /class="face"[^>]*>K</);
  assert.match(cardSvg(kSpades, { themes: { 0: "cms" } }), /class="card [^"]*themed[^"]*"[\s\S]*art-cms full/);
  assert.doesNotMatch(cardSvg(kHearts, { themes: { "3:K": "substances" } }), /themed/, "the old per-card shape draws nothing");
});

test("crate tiers that are only Object.prototype keys are refused and write nothing", () => {
  const file = tmp();
  const lk = openLocker(file);
  for (const tier of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
    assert.deepEqual(lk.open("someone-123", tier), { error: "no such crate" });
    assert.equal(lk.grant("someone-123", tier), false);
  }
  assert.deepEqual(lk.get("someone-123").crates, { common: 0, rare: 0, epic: 0, legendary: 0, pack: 0 });
  assert.deepEqual(openLocker(file).get("someone-123").crates, { common: 0, rare: 0, epic: 0, legendary: 0, pack: 0 }); // nothing was written
});

// catches: old fragments lost on replay, a pass item you hold giving nothing, crafting without the fragments or of
// something owned or not a face card, or fragments lost on restart.
test("fragments: kept from old lines and pass repeats, they craft a missing face card, replayed", async () => {
  const { appendFileSync } = await import("node:fs");
  const file = tmp();
  // An old crate line: a deck piece that is gone now, and the fragments its repeat gave (kept).
  appendFileSync(file, JSON.stringify({ type: "crate", id: PID, tier: "common" }) + "\n" + JSON.stringify({ type: "open", id: PID, tier: "common", item: "deck:pirates:0", frags: 45 }) + "\n");
  let lk = openLocker(file);
  assert.equal(lk.get(PID).frags, 45);
  assert.deepEqual(lk.get(PID).owned, []);
  // A pass item you already hold turns into fragments.
  lk.addXp(PID, "2026-12", XP_PER_TIER * 3);
  assert.deepEqual(lk.claim(PID, "2026-12", 2), { item: "hat:party", frags: 0 });
  appendFileSync(file, JSON.stringify({ type: "open", id: PID, tier: "common", items: ["mouth:smirk"] }) + "\n");
  lk = openLocker(file);
  assert.deepEqual(lk.claim(PID, "2026-12", 3), { item: "mouth:smirk", frags: FRAGMENTS[ITEMS.get("mouth:smirk").rarity] });
  const frags = 45 + FRAGMENTS[ITEMS.get("mouth:smirk").rarity];
  assert.equal(lk.get(PID).frags, frags);
  const J = cardId("cms", "2:J"), two = cardId("cms", "2:2");
  assert.equal(lk.craft(PID, "hat:crown").error, "not a face card");
  assert.equal(lk.craft(PID, "deck:pirates:1").error, "not a face card");
  assert.deepEqual(lk.craft(PID, J), { item: J });
  assert.equal(lk.craft(PID, J).error, "already yours");
  assert.equal(lk.craft(PID, two).error, "not enough fragments");
  lk = openLocker(file);
  assert.equal(lk.get(PID).frags, frags - CRAFT_COST.common);
  assert.ok(lk.get(PID).owned.includes(J));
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
