// The pile shows every play of the trick. It used to keep only the last six (app.js trimmed S.pile with .slice(-6)), so on
// a long trick the bottom play vanished from the table each time the next one landed. Catches the trim coming back in
// any of the places the pile is built, and the table dropping plays it is handed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";

register("./qa-ui-hooks.mjs", import.meta.url);
const { tableHtml } = await import("../client/render.js");
const app = readFileSync(new URL("../client/app.js", import.meta.url), "utf8");

test("app.js never trims the pile: each place it builds the pile keeps every play", () => {
  const builds = [...app.matchAll(/S\.pile = \[[^;]*;/g)].map((m) => m[0]);
  assert.ok(builds.length >= 2, "the trick's plays are added to the pile");
  for (const b of builds) assert.doesNotMatch(b, /\.slice\(/, b);
  const ending = app.match(/pile: ending \? [^:]*:/)[0]; // the last trick of a hand, shown while the hand ends
  assert.doesNotMatch(ending, /\.slice\(/, ending);
});

test("the table draws every play it is handed, oldest at the bottom", () => {
  const n = 4;
  const lobby = { code: "ABCD", phase: "hand", host: 0, numPlayers: n, numDecks: 1, target: 6, moveSecs: 0, botWait: "1", rated: false, scores: Array(n).fill(0),
    seats: Array.from({ length: n }, (_, i) => ({ kind: i === 0 ? "human" : "bot", name: i === 0 ? "Host" : "", connected: true, agent: null })) };
  const st = { seat: 0, turn: 0, hand: [17], hands: null, table: { cards: [40], pattern: { kind: "single" } }, tableSeat: 2, finishOrder: [], passed: Array(n).fill(false),
    cardsLeft: [1, 3, 3, 3], history: [], timeLeft: null, numDecks: 1 };
  const pile = Array.from({ length: 11 }, (_, k) => ({ seat: k % n, cards: [k * 4], fx: "" }));
  const html = tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile, land: null });
  const z = [...html.matchAll(/<div class="play[^"]*" style="[^"]*z-index:(\d+)/g)].map((m) => Number(m[1]));
  assert.deepEqual(z, [...Array(11).keys()]);
});
