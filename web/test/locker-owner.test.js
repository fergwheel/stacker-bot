// Card sets belong to their owner: a play on the pile wears its player's sets (seat.deck), your hand wears yours.
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

register("./qa-ui-hooks.mjs", import.meta.url);
const { tableHtml } = await import("../client/render.js");
const { setCardThemes } = await import("../client/cards-svg.js");

const n = 4;
const deck = (t) => ({ 0: t, 1: null, 2: null, 3: null });
const lobby = { code: "ABCD", phase: "hand", host: 0, numPlayers: n, numDecks: 1, target: 6, moveSecs: 0, botWait: "1", rated: false, scores: Array(n).fill(0),
  seats: [{ kind: "human", name: "Me", deck: deck("space") }, { kind: "human", name: "Ann", deck: deck("spooky") }, { kind: "bot", name: "", deck: null }, { kind: "human", name: "Bo", deck: null }].map((s) => ({ connected: true, agent: null, ...s })) };
const st = { seat: 0, turn: 0, hand: [89, 17], hands: null, table: { cards: [65], pattern: { kind: "single" } }, tableSeat: 0, finishOrder: [], passed: Array(n).fill(false), cardsLeft: [2, 3, 3, 3], history: [], timeLeft: null, numDecks: 1 };
// Each card's id → its set ("" for the classic face).
const sets = (html) => Object.fromEntries(html.split('<svg class="card ').slice(1).map((c) => [c.match(/data-card="(\d+)"/)[1], c.match(/^[^>]*>(?:(?!<svg class="card )[\s\S])*?class="art art-(\w+)"/)?.[1] ?? ""]));
// K♠ 81 by Ann (spooky), Q♠ 73 by a bot (none), J♠ 65 by you; A♠ 89 in your hand.
const pile = [{ seat: 1, cards: [81] }, { seat: 2, cards: [73] }, { seat: 0, cards: [65] }];

// catches: everyone seeing their own sets on other people's cards, a bot's cards wearing your sets, or your own
// cards waiting for the server before they show the set you just picked.
test("pile: each play in its player's sets; your hand and plays in the sets you have now", () => {
  setCardThemes(deck("pirates")); // just picked: the server still says space
  const got = sets(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile }));
  assert.equal(got[81], "spooky");
  assert.equal(got[73], "");
  assert.equal(got[65], "pirates");
  assert.equal(got[89], "pirates");
});

// catches: a spectator seeing the watched hand in their own sets instead of its owner's.
test("watching someone's hand: their sets, not yours", () => {
  setCardThemes(deck("pirates"));
  const got = sets(tableHtml({ lobby, st: { ...st, seat: null, hand: null, hands: [[17], [89], [], []] }, selected: new Set(), canPlay: false, canPass: false, pile: [], watch: { view: 1, you: null } }));
  assert.equal(got[89], "spooky");
});
