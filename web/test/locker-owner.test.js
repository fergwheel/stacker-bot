// Face cards belong to their owner: a play on the pile wears its player's cards (seat.deck), your hand wears yours.
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

register("./qa-ui-hooks.mjs", import.meta.url);
const { tableHtml } = await import("../client/render.js");
const { setCardThemes } = await import("../client/cards-svg.js");

const n = 4;
// A per-card map (as cosmetics.js cleanCards makes it) wearing the Substances art on just these cards. Only its ♥
// cards are drawn, so players are told apart by WHICH ♥ cards each wears, not by theme.
const wear = (...keys) => Object.fromEntries([0, 1, 2, 3].flatMap((s) => ["J", "Q", "K", "A", "2"].map((r) => [`${s}:${r}`, keys.includes(`${s}:${r}`) ? "substances" : null])));
const lobby = { code: "ABCD", phase: "hand", host: 0, numPlayers: n, numDecks: 1, target: 6, moveSecs: 0, botWait: "1", rated: false, scores: Array(n).fill(0),
  seats: [{ kind: "human", name: "Me", deck: wear("3:Q") }, { kind: "human", name: "Ann", deck: wear("3:K") }, { kind: "bot", name: "", deck: null }, { kind: "human", name: "Bo", deck: null }].map((s) => ({ connected: true, agent: null, ...s })) };
// You now wear J♥ and A♥ (just picked; the server still says Q♥).
const mine = wear("3:J", "3:A");
const st = { seat: 0, turn: 0, hand: [95, 17], hands: null, table: { cards: [71], pattern: { kind: "single" } }, tableSeat: 0, finishOrder: [], passed: Array(n).fill(false), cardsLeft: [2, 3, 3, 3], history: [], timeLeft: null, numDecks: 1 };
// Each card's id → its set ("" for the classic face).
const sets = (html) => Object.fromEntries(html.split('<svg class="card ').slice(1).map((c) => [c.match(/data-card="(\d+)"/)[1], c.match(/^[^>]*>(?:(?!<svg class="card )[\s\S])*?class="art art-(\w+)/)?.[1] ?? ""]));
// K♥ 87 by Ann, Q♥ 79 by a bot, J♥ 71 by you; A♥ 95 in your hand.
const pile = [{ seat: 1, cards: [87] }, { seat: 2, cards: [79] }, { seat: 0, cards: [71] }];

// catches: everyone seeing their own sets on other people's cards, a bot's cards wearing your sets, or your own
// cards waiting for the server before they show the set you just picked.
test("pile: each play in its player's sets; your hand and plays in the sets you have now", () => {
  setCardThemes(mine);
  const got = sets(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile }));
  assert.equal(got[87], "substances", "Ann wears her K♥ (you don't)");
  assert.equal(got[79], "", "a bot's Q♥ (the server's stale map for you has Q♥)");
  assert.equal(got[71], "substances", "your J♥: what you picked just now");
  assert.equal(got[95], "substances", "your A♥ in hand");
});

// catches: a spectator seeing the watched hand in their own sets instead of its owner's.
test("watching someone's hand: their sets, not yours", () => {
  setCardThemes(mine);
  const got = sets(tableHtml({ lobby, st: { ...st, seat: null, hand: null, hands: [[17], [87, 95], [], []] }, selected: new Set(), canPlay: false, canPass: false, pile: [], watch: { view: 1, you: null } }));
  assert.equal(got[87], "substances");
  assert.equal(got[95], "", "Ann doesn't wear the A♥; you do");
});

// catches: a seat wearing only some of a theme's cards drawing the rest themed too (per-card, not per-suit).
test("pile: only the cards a player wears are themed", () => {
  setCardThemes({});
  const got = sets(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile: [{ seat: 1, cards: [87] }, { seat: 1, cards: [79] }] }));
  assert.equal(got[87], "substances");
  assert.equal(got[79], "");
  assert.equal(got[95], "", "your hand: nothing worn");
});
