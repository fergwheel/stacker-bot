// Pool Float's easter egg (client/poollady.js): five taps on the lady in a row float her top off. "In a row" = no tap
// anywhere else between them and no more than GAP_MS from one to the next. Also: her two pictures exist, and she is
// drawn by her own element (not the scene), so she can be tapped.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { GAP_MS, TAPS, tapCounter } from "../client/poollady.js";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("five taps in a row, each within the gap, and the fifth says so; then it starts over", () => {
  assert.equal(TAPS, 5);
  const c = tapCounter();
  assert.deepEqual([0, 400, 800, 1200].map((t) => c.tap(t)), [1, 2, 3, 4], "fewer than five never trigger");
  assert.equal(c.tap(1600), TAPS);
  assert.equal(c.count, 0, "starts over after the fifth");
  assert.equal(c.tap(1700), 1);
});

test("a tap anywhere else in between starts the count over", () => {
  const c = tapCounter();
  for (const t of [0, 100, 200, 300]) c.tap(t);
  c.miss();
  assert.equal(c.count, 0);
  assert.deepEqual([400, 500, 600, 700].map((t) => c.tap(t)), [1, 2, 3, 4], "four after the miss are not five");
  assert.equal(c.tap(800), TAPS, "five after the miss are");
});

test("a gap longer than GAP_MS starts the count over; exactly GAP_MS still counts", () => {
  const c = tapCounter();
  for (const t of [0, 1, 2]) c.tap(t);
  assert.equal(c.tap(2 + GAP_MS + 1), 1, "too slow: this tap is the first of a new run");
  const d = tapCounter();
  let t = 0;
  for (let i = 1; i < TAPS; i++, t += GAP_MS) assert.equal(d.tap(t), i);
  assert.equal(d.tap(t), TAPS, "every gap exactly GAP_MS");
});

test("her pictures exist, the scene no longer draws her, and her element does", () => {
  for (const f of ["pool-lady.svg", "pool-lady-off.svg"]) assert.ok(existsSync(new URL(`../client/skins/${f}`, import.meta.url)), f);
  const skins = read("client/skins.css");
  assert.doesNotMatch(skins.match(/\[data-skin="pool"\]::after \{[^}]*\}/)[0], /pool-lady/, "not in the scene: a pseudo-element can't be tapped");
  assert.match(skins, /\[data-skin="pool"\] #poollady \{[^}]*url\(\/skins\/pool-lady\.svg\)/);
  assert.match(skins, /\[data-skin="pool"\] #poollady\.off \{[^}]*url\(\/skins\/pool-lady-off\.svg\)/);
  assert.match(read("client/index.html"), /<script type="module" src="\/poollady\.js"><\/script>/);
});
