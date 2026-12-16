// QA for: combos-sort hand gaps (--g / --rg), lobby "Bot for open chairs" keeping its pick, review table panel.
// Client view code imports "/engine/..." (browser-absolute); qa-ui-hooks.mjs maps it to web/engine for node.
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

register("./qa-ui-hooks.mjs", import.meta.url);
const { tableHtml, lobbyHtml } = await import("../client/render.js");
const { groupHand } = await import("../client/hand-sort.js");
const { deal, handSize } = await import("../engine/cards.js");
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../client/style.css", import.meta.url), "utf8");
const extras = readFileSync(new URL("../client/extras.css", import.meta.url), "utf8");

const lobbyOf = (n, extra = {}) => ({ code: "ABCD", phase: "lobby", host: 0, numPlayers: n, numDecks: 1, target: 6, moveSecs: 30, botWait: "3-5", rated: false, scores: Array(n).fill(0),
  seats: Array.from({ length: n }, (_, i) => ({ kind: i === 0 ? "human" : "open", name: i === 0 ? "Host" : "", connected: i === 0, agent: null })), ...extra });

const stateOf = (hand, n) => ({ seat: 0, turn: 0, hand, hands: null, table: null, tableSeat: null, finishOrder: [], passed: Array(n).fill(false), cardsLeft: Array(n).fill(hand.length), history: [], timeLeft: null });

function render(hand, n, combos) {
  return tableHtml({ lobby: lobbyOf(n), st: stateOf(hand, n), selected: new Set(), canPlay: true, canPass: false, combos });
}
const num = (html, re) => Number(html.match(re)?.[1]);

test("combos hand: --g equals the number of .gs gaps and each row's --rg equals its own gaps", () => {
  for (let t = 0; t < 200; t++) {
    const [n, d] = [[4, 1], [5, 2], [6, 2], [3, 1]][t % 4];
    const hand = deal(n, Math.random, d).hands[0];
    const html = render(hand, n, true);
    const g = num(html, /--k:\d+;--g:(\d+)/);
    assert.equal(g, (html.match(/class="cbtn gs"/g) ?? []).length, "--g counts every gap");
    const rgs = [...html.matchAll(/--rg:(\d+)/g)].map((m) => Number(m[1]));
    assert.equal(rgs.reduce((a, b) => a + b, 0), g, "row gaps add up to --g");
    assert.equal((html.match(/class="cbtn/g) ?? []).length, hand.length, "no card dropped");
  }
});

test("rank sort hand: no gaps (--g:0, --rg:0)", () => {
  const hand = deal(5, Math.random, 2).hands[0];
  const html = render(hand, 5, false);
  assert.equal(num(html, /--g:(\d+)/), 0);
  assert.ok([...html.matchAll(/--rg:(\d+)/g)].every((m) => m[1] === "0"));
  assert.equal(handSize(5, 2), 20);
  assert.equal((html.match(/class="handrow"/g) ?? []).length, 2, "20 cards split into two rows");
});

test("css: --step subtracts the gap total (single row via --g, split rows via --rg), and the gaps narrow before the cards overrun", () => {
  assert.match(css, /\.cbtn \{ --gap: clamp\(4px, \(100cqw - var\(--cw\) - \(var\(--k\) - 1\) \* 17px\) \/ max\(var\(--g, 0\), 1\), 14px\);\s*--step: clamp\(17px, \(100cqw - var\(--cw\) - var\(--g, 0\) \* var\(--gap\)\) \/ \(var\(--k\) - 1\)/);
  assert.match(css, /\.hand\.split \.cbtn \{ --gap: clamp\(4px, \(100cqw - var\(--cw\) - \(var\(--rk\) - 1\) \* 24px\) \/ max\(var\(--rg, 0\), 1\), 14px\);\s*--step: clamp\(24px, \(100cqw - var\(--cw\) - var\(--rg, 0\) \* var\(--gap\)\)/);
  assert.match(css, /\.hand \.cbtn\.gs \{ margin-left: calc\(var\(--step\) - var\(--cw\) \+ var\(--gap\)\)/, "the gap laid is the gap subtracted");
  const mobile = readFileSync(new URL("../client/mobile.css", import.meta.url), "utf8");
  assert.match(mobile, /\.tablecol \.hand\.split \.cbtn \{ --gap: clamp\(4px, \(100cqw - var\(--cw\) - \(var\(--rk\) - 1\) \* 17px\) \/ max\(var\(--rg, 0\), 1\), 14px\);\s*--step: clamp\(17px, \(100cqw - var\(--cw\) - var\(--rg, 0\) \* var\(--gap\)\)/);
});

// Width model of the CSS above. Real layout confirmed in-browser: 13 cards of 78px in 7 groups (sets first) in a 355px
// column span x=10..365 (gaps 10px), where 14px gaps had run it to x=-2..378. A row fits when it is no wider than its column.
function rowWidth(k, g, container, min, cw = 52) {
  if (k === 1) return cw;
  const gap = Math.min(14, Math.max(4, (container - cw - (k - 1) * min) / Math.max(g, 1)));
  const step = Math.min(cw * 0.82, Math.max(min, (container - cw - g * gap) / (k - 1)));
  return cw + (k - 1) * step + g * gap;
}
test("combos hand: 20-card row with 9 gaps stays inside 390px", () => {
  assert.ok(rowWidth(10, 9, 358, 24) <= 390, `width ${rowWidth(10, 9, 358, 24)}px`);
});
test("combos hand on a 375px phone with big cards (78px): 13 cards in 7 groups stay inside the 355px column", () => {
  assert.ok(rowWidth(13, 7, 355, 17, 78) <= 355, `width ${rowWidth(13, 7, 355, 17, 78)}px`);
  assert.equal(rowWidth(13, 0, 355, 17, 78), 355, "no groups: the cards alone fan to the column");
});
test("combos hand at 390px (container 358): seeded random deals stay inside the 390px viewport", () => {
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const bad = [];
  for (const [n, d] of [[5, 2], [4, 1], [8, 2], [6, 2], [3, 1], [7, 2]]) {
    for (let t = 0; t < 800; t++) for (const h of deal(n, rnd, d).hands) {
      const groups = groupHand(h); const flat = groups.flat(); const gs = new Set(groups.slice(1).map((x) => x[0]));
      const half = flat.length >= 14 ? Math.ceil(flat.length / 2) : flat.length;
      const rows = [flat.slice(0, half), flat.slice(half)].filter((r) => r.length);
      for (const r of rows) {
        const g = r.filter((c) => gs.has(c)).length;
        const w = rowWidth(r.length, g, 358, rows.length > 1 ? 24 : 17);
        if (w > 390) bad.push(`${n}p/${d}d row k=${r.length} g=${g} width=${w.toFixed(0)}`);
      }
    }
  }
  assert.equal(bad.length, 0, `rows wider than the 390px viewport: ${bad.length}, e.g. ${bad.slice(0, 3).join("; ")}`);
});

test("lobby: fillAgent marks that option selected; default, unknown, and markup-looking values are safe", () => {
  const agents = ["random", "greedy"];
  const mk = (fillAgent) => lobbyHtml({ lobby: lobbyOf(4), seat: 0, agents, models: [], link: "http://x/#lobby=ABCD", pending: false, fillAgent });
  const sel = (html) => [...html.matchAll(/<option value="([^"]*)"( selected)?>/g)].filter((m) => ["random", "greedy"].includes(m[1])).map((m) => m[1] + (m[2] ? "*" : ""));
  const fill = (html) => html.match(/<select id="fillagent"[\s\S]*?<\/select>/)[0];
  assert.deepEqual(sel(fill(mk("greedy"))), ["random", "greedy*"]);
  assert.deepEqual(sel(fill(mk("random"))), ["random*", "greedy"]);
  assert.deepEqual(sel(fill(mk(undefined))), ["random", "greedy"], "no pick: browser default (first)");
  assert.deepEqual(sel(fill(mk("nope"))), ["random", "greedy"], "stale pick not offered: nothing selected, falls back to first");
  assert.doesNotMatch(fill(mk('"><script>')), /<script>/);
});

test("lobby: seat dropdowns are not affected by fillAgent", () => {
  const html = lobbyHtml({ lobby: lobbyOf(4), seat: 0, agents: ["random", "greedy"], models: [], link: "x", pending: false, fillAgent: "greedy" });
  const seatSels = [...html.matchAll(/<select[^>]*data-seat[\s\S]*?<\/select>/g)].map((m) => m[0]);
  assert.ok(seatSels.length >= 3);
  for (const s of seatSels) assert.doesNotMatch(s, /value="greedy" selected/, "open seats stay on 'open'");
});

test("review css: .rv-strengths table has the panel background", () => {
  assert.match(extras, /\.rv-strengths \{[^}]*background: var\(--panel\)/);
});
