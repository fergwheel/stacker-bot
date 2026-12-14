// The table's deck is the host's (lobby.deck): every card at the table wears it, your hand and every play on the
// pile, whoever played it and whatever deck you picked for yourself.
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

register("./qa-ui-hooks.mjs", import.meta.url);
const { tableHtml } = await import("../client/render.js");
const { setCardThemes } = await import("../client/cards-svg.js");
const { deckCards } = await import("../client/cosmetics.js");

const n = 4;
const seats = [{ kind: "human", name: "Me" }, { kind: "human", name: "Ann" }, { kind: "bot", name: "" }, { kind: "human", name: "Bo" }].map((s) => ({ connected: true, agent: null, ...s }));
const lobby = (deck) => ({ code: "ABCD", phase: "hand", host: 1, numPlayers: n, numDecks: 1, target: 6, moveSecs: 0, botWait: "1", rated: false, scores: Array(n).fill(0), deck, seats });
const st = { seat: 0, turn: 0, hand: [89, 17], hands: null, table: { cards: [65], pattern: { kind: "single" } }, tableSeat: 0, finishOrder: [], passed: Array(n).fill(false), cardsLeft: [2, 3, 3, 3], history: [], timeLeft: null, numDecks: 1 };
// Each face-up card's id → its deck ("" for the classic face); face-down backs (the others' fans) are skipped.
const sets = (html) => Object.fromEntries(html.split('<svg class="card ').slice(1).filter((c) => !c.startsWith("back")).map((c) => [c.match(/data-card="(\d+)"/)[1], c.match(/^[^>]*>(?:(?!<svg class="card )[\s\S])*?class="art art-(\w+)[ "]/)?.[1] ?? ""]));
// K♠ 81 by Ann (the host), Q♠ 73 by a bot, J♠ 65 by you; A♠ 89 in your hand; 17 (a 5) is a number card.
const pile = [{ seat: 1, cards: [81] }, { seat: 2, cards: [73] }, { seat: 0, cards: [65] }];

// catches: a play wearing its player's deck (or yours) instead of the table's, your hand in your own deck, or a
// number card themed.
test("the table's deck: your hand and every play on the pile, whoever played it", () => {
  setCardThemes(deckCards("places")); // your own pick does not reach the table
  const got = sets(tableHtml({ lobby: lobby(deckCards("animals")), st, selected: new Set(), canPlay: true, canPass: false, pile }));
  assert.deepEqual([got[81], got[73], got[65], got[89], got[17]], ["animals", "animals", "animals", "animals", ""]);
});

// catches: a classic table drawing your own deck.
test("a classic table (no deck) draws every card classic", () => {
  setCardThemes(deckCards("places"));
  const got = sets(tableHtml({ lobby: lobby(null), st, selected: new Set(), canPlay: true, canPass: false, pile }));
  assert.deepEqual([got[81], got[73], got[65], got[89]], ["", "", "", ""]);
});

// catches: a spectator seeing the watched hand in their own deck instead of the table's.
test("watching someone's hand: the table's deck", () => {
  setCardThemes(deckCards("places"));
  const got = sets(tableHtml({ lobby: lobby(deckCards("cms")), st: { ...st, seat: null, hand: null, hands: [[17], [89], [], []] }, selected: new Set(), canPlay: false, canPass: false, pile: [], watch: { view: 1, you: null } }));
  assert.equal(got[89], "cms");
});
