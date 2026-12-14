// Seat card: tapping another seat's name opens a small profile (leaderboard name, rank and rating, Add friend, Profile).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("./qa-ui-hooks.mjs", import.meta.url);

const { lobbyHtml } = await import("../client/render.js");
const models = JSON.parse(readFileSync(new URL("../models.json", import.meta.url), "utf8"));
const lobby = { code: "ABCD", phase: "lobby", host: 0, numPlayers: 4, numDecks: 1, target: 6, moveSecs: 30, botWait: "3-5", rated: false, scores: [0, 0, 0, 0],
  seats: [{ kind: "human", name: "Me", lb: "Me", connected: true }, { kind: "human", name: "Bobby", lb: "Bob", connected: true },
    { kind: "human", name: "Guesty", lb: null, connected: true }, { kind: "bot", name: "Ava", lb: null, connected: true, agent: "greedy" }] };
const friends = { name: "Me", friends: [], incoming: [], sent: [] };
const player = { ask: "Bob", name: "Bob", rating: 1062, rated: { matches: 7, wins: 4 } };
const base = { muted: false, report: true, reported: false, friends, newTab: true };
const card = (seat, menu) => { const h = lobbyHtml({ lobby, seat: 0, agents: [], models, link: "x", pending: false, friends, menu: { seat, ...base, ...menu } }); const at = h.indexOf('class="seatmenu'); return h.slice(at, h.indexOf('class="pod', at)); };

test("a ranked person: leaderboard name, table name, rank and rating, Add friend, Profile link", () => {
  const h = card(1, { kind: "human", name: "Bobby", lb: "Bob", ask: "Bob", player });
  assert.match(h, /class="pcname">Bob</);
  assert.match(h, /at the table: Bobby/);
  assert.match(h, /Gold III.*<b class="elo">1062<\/b>/s);
  assert.match(h, /data-act="addFriend" data-name="Bob"/);
  assert.match(h, /href="#player=Bob" target="_blank"/);
  assert.match(h, /data-act="mute"/);
  assert.match(h, /data-act="report"/);
});

test("friend state: Requested after asking, Friends once mutual; loading before the reply", () => {
  assert.match(card(1, { kind: "human", name: "Bobby", lb: "Bob", ask: "Bob", player, friends: { ...friends, sent: ["Bob"] } }), />Requested</);
  assert.match(card(1, { kind: "human", name: "Bobby", lb: "Bob", ask: "Bob", player, friends: { ...friends, friends: [{ name: "Bob" }] } }), />Friends</);
  assert.match(card(1, { kind: "human", name: "Bobby", lb: "Bob", ask: "Bob", player: null }), /Loading/);
});

test("a guest: no rating, no friend button, no profile link; a bot: no friend button", () => {
  const g = card(2, { kind: "human", name: "Guesty", lb: null, ask: null, player: null });
  assert.match(g, /Guest · not ranked/);
  assert.doesNotMatch(g, /addFriend|#player=/);
  const b = card(3, { kind: "bot", name: "Ava", lb: null, ask: "Ava", player: { ask: "Ava", missing: true } });
  assert.doesNotMatch(b, /addFriend|#player=/);
});

// catches: the seat card (and #player page) finding nobody for a person who picked a name but has no rated match yet.
test("server: player() finds a season-named person with no board row, unranked; exact name only", async () => {
  const { openLeaderboard } = await import("../server/leaderboard.js");
  const board = openLeaderboard(null);
  assert.equal(board.claim("Bob", "pid-bob"), true);
  const p = board.player("Bob");
  assert.equal(p.name, "Bob");
  assert.equal(p.rating, null);
  assert.equal(p.code, null);
  assert.equal(board.player("bob"), null, "exact leaderboard name, as for board rows");
  assert.equal(board.player("Nobody"), null);
});
