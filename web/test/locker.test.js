// Locker: crates and card packs earned at match end, opened on the server, looks and face cards checked against what
// you own, seats carry looks.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { register } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { AVATAR_LOOT, CARD_KEYS, CARD_LOOT, CRATES, DEFAULT_LOOK, ITEMS, PACK_SIZE, THEMES, canGive, cleanCards, cleanLook, rollCrate } from "../client/cosmetics.js";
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

// catches: a crate giving an item you already own, ignoring its odds, or a full collection crashing.
test("rollCrate win: avatar items only, never one you own, follows the odds, [] once you own them all", () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const owned = new Set();
  for (let i = 0; i < AVATAR_LOOT.length; i++) {
    const got = rollCrate("win", owned, rand);
    assert.equal(got.length, 1, `roll ${i}`);
    const [item] = got;
    assert.ok(ITEMS.has(item) && !owned.has(item), `roll ${i}: ${item}`);
    assert.notEqual(ITEMS.get(item).kind, "card", `the winner's crate gave a card: ${item}`);
    owned.add(item);
  }
  assert.deepEqual(rollCrate("win", owned, rand), []);
  assert.equal(canGive("win", owned), false);
  const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
  for (let i = 0; i < 20000; i++) counts[ITEMS.get(rollCrate("win", new Set(), rand)[0]).rarity]++;
  for (const [r, pct] of Object.entries(CRATES.win.odds)) assert.ok(Math.abs(counts[r] / 200 - pct) < 1.5, `${r}: ${counts[r] / 200}% vs ${pct}%`);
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
  assert.ok(![...ITEMS.keys()].some((id) => id.startsWith("deck:")), "the old per-suit sets are gone");
  assert.deepEqual(CRATES.pack.odds, CRATES.win.odds, "packs roll at the winner's crate odds");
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
  const none = Object.fromEntries(CARD_KEYS.map((k) => [k, null]));
  assert.deepEqual(cleanCards(null), none);
  const own = new Set(["card:substances:0:J", "card:cms:3:2", "deck:substances:0", "card:pirates:1:J"]);
  // The old { suit: theme } shape: every key is dropped.
  assert.deepEqual(cleanCards({ 0: "substances", 3: "cms" }, own), none);
  assert.deepEqual(cleanCards({ "0:J": "substances", "0:Q": "substances", "3:2": "cms", "2:2": "cms", "1:J": "nope", "9:J": "substances", "0:J ": "x" }, own), { ...none, "0:J": "substances", "3:2": "cms" });
  // A theme that was taken out of the catalog: dropped even though an old line says you own it.
  assert.deepEqual(cleanCards({ "1:J": "pirates" }, own), none);
});

// catches: opening crates you don't have, unlocks lost on restart, setLook accepting what you don't own, or old
// lines (runner-up crates, per-suit sets, cards from a theme since taken out) turning into something.
test("openLocker: grant, open a crate and a pack, wear; replayed from the file", async () => {
  const { appendFileSync } = await import("node:fs");
  const file = tmp();
  appendFileSync(file, [{ type: "crate", id: PID, tier: "second" }, { type: "open", id: PID, tier: "win", item: "deck:spooky:0" }, { type: "open", id: PID, tier: "pack", items: ["card:pirates:0:J"] }, { type: "open", id: PID, tier: "constructor", items: [] }].map((x) => JSON.stringify(x) + "\n").join(""));
  let lk = openLocker(file);
  assert.deepEqual(lk.get(PID).crates, { win: 0, pack: 0 });
  assert.deepEqual(lk.get(PID).owned, []);
  assert.equal(lk.open(PID, "win").error, "no crate to open");
  assert.equal(lk.open(PID, "pack").error, "no card pack to open");
  assert.equal(lk.open(PID, "second").error, "no such crate");
  lk.grant(PID, "win");
  lk.grant(PID, "pack");
  lk.grant(PID, "pack");
  lk.grant(PID, "second");
  const { items: [item] } = lk.open(PID, "win", () => 0.999);
  assert.equal(ITEMS.get(item).rarity, "legendary");
  assert.notEqual(ITEMS.get(item).kind, "card");
  assert.equal(lk.open(PID, "win").error, "no crate to open");
  const { items: cards } = lk.open(PID, "pack");
  assert.equal(cards.length, PACK_SIZE);
  lk = openLocker(file);
  const got = lk.get(PID);
  assert.deepEqual(got.crates, { win: 0, pack: 1 });
  assert.deepEqual(got.owned.sort(), [item, ...cards].sort());
  assert.equal(lk.lookOf(PID), null);
  lk.setLook(PID, { base: "custom", hat: "crown", eyes: "wink" }, { [ITEMS.get(cards[0]).ck]: ITEMS.get(cards[0]).theme });
  assert.equal(lk.lookOf(PID).hat, item === "hat:crown" ? "crown" : "none");
  assert.equal(lk.lookOf(PID).eyes, "dots", "wink is a crate item");
  assert.equal(openLocker(file).lookOf(PID).base, "custom");
  assert.equal(openLocker(file).get(PID).cards[ITEMS.get(cards[0]).ck], ITEMS.get(cards[0]).theme);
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
test("server: match winner gets a winner's crate, the look shows on the seat, openCrate unlocks", async () => {
  const s = await boot({ resultsFile: tmp(), rankedBots: { greedy: "stackerbot v0.1" } });
  const h = await client(s);
  h.autoplay();
  await h.ask({ type: "rename", pid: PID, name: "Locky" }, "profile");
  const empty = await h.ask({ type: "locker", pid: PID }, "locker");
  assert.deepEqual(empty.crates, { win: 0, pack: 0 });
  assert.equal(Object.keys(empty.cards).length, 20);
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
  const tier = better === 0 ? "win" : better === 1 ? "pack" : null;
  assert.deepEqual(over.crates ?? [], tier ? [{ seat: 0, tier }] : []);
  const after = await h.ask({ type: "locker", pid: PID }, "locker");
  assert.equal(after.crates.win + after.crates.pack, tier ? 1 : 0);
  if (tier) {
    const opened = await h.ask({ type: "openCrate", pid: PID, tier }, "locker");
    assert.equal(opened.opened.tier, tier);
    assert.equal(opened.opened.items.length, tier === "pack" ? PACK_SIZE : 1);
    assert.ok(opened.opened.items.every((id) => ITEMS.has(id) && (ITEMS.get(id).kind === "card") === (tier === "pack")));
    assert.deepEqual(opened.owned.sort(), [...opened.opened.items].sort());
  }
  assert.equal((await h.ask({ type: "openCrate", pid: PID, tier: "win" }, "locker")).message, "no crate to open");
  assert.equal((await h.ask({ type: "openCrate", pid: PID, tier: "constructor" }, "locker")).message, "no such crate");
  assert.equal((await h.ask({ type: "setLook", pid: PID, look: "x" }, "locker")).message, "bad look");
  h.close();
});

// catches: second place getting a crate instead of a card pack, or both places getting the same thing.
test("server: three people at one table, first gets a winner's crate and second a card pack", async () => {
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
  assert.deepEqual([...over.crates].sort((a, b) => a.seat - b.seat), [{ seat: order[0], tier: "win" }, { seat: order[1], tier: "pack" }].sort((a, b) => a.seat - b.seat));
  const lk = await cs[order[1]].ask({ type: "locker", pid: pids[order[1]] }, "locker");
  assert.deepEqual(lk.crates, { win: 0, pack: 1 });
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
      const svg = cardSvg(id, { themes: { [it.ck]: it.theme } }), s = themedCenter(it.theme, r, it.suit);
      assert.ok(!bad(svg) && !bad(s), it.id);
      if (s) { assert.ok(s.length > 200, it.id); assert.match(svg, /class="card [^"]*themed/, it.id); }
      else assert.match(svg, r <= 10 ? /class="face"/ : /class="pip"/, `${it.id}: no art, so the classic face`);
    }
  }
});

// catches: a seat showing cards its player doesn't own, or an all-classic map sent as if worn.
test("cardsOf: a seat's worn face cards, only owned ones, null when none", async () => {
  const { writeFileSync } = await import("node:fs");
  const file = tmp();
  writeFileSync(file, JSON.stringify({ type: "crate", id: PID, tier: "pack" }) + "\n" + JSON.stringify({ type: "open", id: PID, tier: "pack", items: ["card:substances:0:K", "card:substances:0:2", "card:cms:3:J"] }) + "\n");
  const lk = openLocker(file);
  assert.equal(lk.cardsOf(PID), null);
  lk.setLook(PID, { base: "plain" }, { "0:K": "substances", "0:2": "cms", "3:J": "cms", 0: "substances" });
  const none = Object.fromEntries(CARD_KEYS.map((k) => [k, null]));
  assert.deepEqual(lk.cardsOf(PID), { ...none, "0:K": "substances", "3:J": "cms" });
  lk.setLook(PID, { base: "plain" }, {});
  assert.equal(lk.cardsOf(PID), null);
});

// catches: a theme with no art yet drawing an empty middle instead of the classic face.
test("cardSvg: per-card themes; a theme without art draws the classic face", async () => {
  const { cardSvg } = await import("../client/cards-svg.js");
  const kSpades = 10 * 8 + 1, kHearts = 10 * 8 + 3 * 2 + 1;
  assert.match(cardSvg(kHearts, { themes: { "3:K": "substances" } }), /class="card [^"]*themed[^"]*"[\s\S]*art-substances/);
  assert.doesNotMatch(cardSvg(kSpades, { themes: { "3:K": "substances" } }), /themed/, "only the K♥ is themed");
  // every catalog theme has art now (cms included), so an unknown key stands in for one without
  const noArt = cardSvg(kSpades, { themes: { "0:K": "no-such-theme" } });
  assert.doesNotMatch(noArt, /themed|class="art/);
  assert.match(noArt, /class="face"[^>]*>K</);
  assert.match(cardSvg(kSpades, { themes: { "0:K": "cms" } }), /class="card [^"]*themed[^"]*"[\s\S]*art-cms full/);
  assert.doesNotMatch(cardSvg(kHearts, { themes: { 3: "substances" } }), /themed/, "the old per-suit shape draws nothing");
});
