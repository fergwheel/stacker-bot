// QA edges for the seat card (seat-card.test.js covers the happy paths): player() for named-but-unrated people,
// season rollover, privacy, and the card's iOS-app link, escaping and unrated/missing states.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { register } from "node:module";

register("./qa-ui-hooks.mjs", import.meta.url);

const { lobbyHtml } = await import("../client/render.js");
const { openLeaderboard } = await import("../server/leaderboard.js");
const models = JSON.parse(readFileSync(new URL("../models.json", import.meta.url), "utf8"));
const friends = { name: "Me", friends: [], incoming: [], sent: [] };
const mkLobby = (seat) => ({ code: "ABCD", phase: "lobby", host: 0, numPlayers: 4, numDecks: 1, target: 6, moveSecs: 30, botWait: "3-5", rated: false, scores: [0, 0, 0, 0],
  seats: [{ kind: "human", name: "Me", lb: "Me", connected: true }, seat, { kind: "open" }, { kind: "open" }] });
const card = (seat, menu) => { const lobby = mkLobby(seat); const h = lobbyHtml({ lobby, seat: 0, agents: [], models, link: "x", pending: false, friends, menu: { seat: 1, muted: false, report: true, reported: false, friends, newTab: true, ...menu } }); const at = h.indexOf('class="seatmenu'); return h.slice(at, h.indexOf('class="pod', at)); };
const human = (name, lb) => ({ kind: "human", name, lb, connected: true });
const mem = (lines) => { const f = path.join(mkdtempSync(path.join(tmpdir(), "seatcard-")), "results.jsonl"); writeFileSync(f, lines.map((l) => JSON.stringify(l)).join("\n") + "\n"); return f; };

test("player(): a named, unrated person's profile has no pid/id and the name stays locked to them", () => {
  const b = openLeaderboard(null);
  b.claim("Nora", "pid-n");
  const p = b.player("Nora");
  assert.deepEqual(Object.keys(p).filter((k) => /^(id|pid)$/i.test(k)), []);
  assert.equal(p.named, true);
  assert.deepEqual(p.rated, { matches: 0, wins: 0 });
  assert.equal(b.claim("Nora", "pid-other"), false);
  assert.equal(b.player(" Nora"), null, "no trimming: exact name only");
  assert.equal(b.player("NORA"), null);
});

test("player(): a rated row still wins over the name-only path (rating number, not null)", () => {
  const f = mem([{ type: "season", n: 2, t: Date.now() - 1000 }, { type: "name", name: "Rita", id: "r" }, { type: "name", name: "Gus", id: "g" },
    ...Array.from({ length: 5 }, () => ({ type: "match", t: Date.now(), rated: true, numPlayers: 2, target: 6, players: [{ id: "r", name: "Rita", bot: false }, { id: "g", name: "Gus", bot: false }], scores: [6, 2] }))]);
  const b = openLeaderboard(f, [], {}, 2);
  assert.ok(b.player("Rita").rating > 1000);
  assert.equal(b.player("Rita").rated.matches, 5);
});

test("player(): a new season frees the name, so a stale card lookup finds nobody", () => {
  const f = mem([{ type: "season", n: 2, t: Date.now() - 1000 }, { type: "name", name: "Nora", id: "n" }]);
  assert.equal(openLeaderboard(f, [], {}, 2).player("Nora").name, "Nora");
  assert.equal(openLeaderboard(f, [], {}, 3).player("Nora"), null);
});

test("player(): reserved bot names are never a person's profile; a person who never named is not findable", () => {
  const b = openLeaderboard(null, ["stackerbot"]);
  assert.equal(b.claim("stackerbot", "pid-x"), false);
  assert.equal(b.player("stackerbot"), null);
  assert.equal(b.player("Nobody"), null);
});

test("card: a named person with no rated match shows Unranked and still has a Profile link", () => {
  const h = card(human("Noo", "Nora"), { kind: "human", name: "Noo", lb: "Nora", ask: "Nora", player: { ask: "Nora", name: "Nora", rating: null, rated: { matches: 0, wins: 0 } } });
  assert.match(h, /Unranked/i);
  assert.doesNotMatch(h, /class="elo"/);
  assert.match(h, /href="#player=Nora"/);
  assert.match(h, /data-act="addFriend" data-name="Nora"/);
});

test("card: iOS app (newTab false) opens the Profile link in the same tab", () => {
  const h = card(human("Bobby", "Bob"), { kind: "human", name: "Bobby", lb: "Bob", ask: "Bob", player: { ask: "Bob", name: "Bob", rating: 1000, rated: { matches: 1, wins: 0 } }, newTab: false });
  assert.match(h, /href="#player=Bob"/);
  assert.doesNotMatch(h, /target=|_blank/);
});

test("card: incoming request shows Accept; the player reply being missing hides Profile but keeps the friend button", () => {
  const fr = { ...friends, incoming: ["Bob"] };
  const h = card(human("Bobby", "Bob"), { kind: "human", name: "Bobby", lb: "Bob", ask: "Bob", player: { ask: "Bob", missing: true }, friends: fr });
  assert.match(h, />Accept</);
  assert.doesNotMatch(h, /#player=/);
});

test("card: names are escaped and the profile href is URL-encoded", () => {
  const evil = `<img src=x onerror=alert(1)>`;
  const h = card(human(evil, "A&B #1"), { kind: "human", name: evil, lb: "A&B #1", ask: "A&B #1", player: { ask: "A&B #1", name: "A&B #1", rating: 1000, rated: { matches: 6, wins: 3 } } });
  assert.doesNotMatch(h, /<img/);
  assert.match(h, /href="#player=A%26B%20%231"/);
  assert.match(h, /aria-label="A&amp;B #1"/);
});

test("card: no leaderboard name, same table name: no 'at the table' line; names that differ show it once", () => {
  assert.doesNotMatch(card(human("Bob", "Bob"), { kind: "human", name: "Bob", lb: "Bob", ask: "Bob", player: null }), /at the table/);
  assert.equal((card(human("Bobby", "Bob"), { kind: "human", name: "Bobby", lb: "Bob", ask: "Bob", player: null }).match(/at the table/g) || []).length, 1);
});

test("card: a bot card (board lookup missing): no friend button, no Profile link, no Report; Mute stays", () => {
  const h = card({ kind: "bot", name: "greedy #2", lb: null, connected: true, agent: "greedy" }, { kind: "bot", name: "greedy #2", lb: null, ask: "greedy #2", player: { ask: "greedy #2", missing: true }, report: false });
  assert.doesNotMatch(h, /addFriend|#player=|data-act="report"/);
  assert.match(h, /data-act="mute"/);
});
