// Where each seat's cards-left chip goes on a phone: camera.css reads the classes pod() gives a seat. A side seat
// (left / right) has its chip under it, an upper side seat (up) beside it on the side away from the table, and a tight
// seat (a neighbour stands where the chip would go) on its own foot.
// catches: a crowded seat (the middle side seats at 7 and 8, the top seat at 6 and 8, the bottom at 7 and 8) losing
// "tight", so its chip lands on a neighbour's name or cards; or a roomy seat gaining it, so its chip covers its cards
// for nothing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("./qa-ui-hooks.mjs", import.meta.url);

const { lobbyHtml } = await import("../client/render.js");
const bot = (i) => ({ kind: "bot", name: `B${i}`, connected: true, agent: "greedy" });
const lobby = (n) => ({ code: "ABCD", phase: "lobby", host: 0, numPlayers: n, numDecks: 1, target: 6, moveSecs: 30, botWait: "3-5", rated: false,
  scores: Array(n).fill(0), seats: Array.from({ length: n }, (_, i) => bot(i)) });
// The place words of each seat, from the bottom seat (yours) round the table.
const places = (n) => [...lobbyHtml({ lobby: lobby(n), seat: 0, agents: ["greedy"], models: [], link: "x", pending: false })
  .matchAll(/<div class="pod ([^"]*)" data-seat="(\d)"/g)]
  .sort((a, b) => a[2] - b[2]).map((m) => m[1].split(" ").filter((c) => ["left", "right", "up", "tight"].includes(c)).join(" "));

test("seat places at 3 to 8 seats: under for side seats, beside for upper ones, on the foot where it is tight", () => {
  assert.deepEqual(places(3), ["", "left up", "right up"]);
  assert.deepEqual(places(4), ["", "left", "up", "right"]);
  assert.deepEqual(places(5), ["", "left", "left up", "right up", "right"]);
  assert.deepEqual(places(6), ["", "left", "left up", "up tight", "right up", "right"]);
  assert.deepEqual(places(7), ["tight", "left", "left tight", "left up", "right up", "right tight", "right"]);
  assert.deepEqual(places(8), ["tight", "left", "left tight", "left up", "up tight", "right up", "right tight", "right"]);
});

test("css: a tight seat's chip leaves the under-the-seat rule and sits on its foot, phones upright and on their side", () => {
  const css = readFileSync(new URL("../client/camera.css", import.meta.url), "utf8");
  const block = css.split("@media (max-width: 600px), (orientation: landscape) and (max-height: 500px) {")[1].split("\n}")[0];
  assert.match(block, /\.pod:is\(\.left, \.right\):not\(\.up, \.tight\) \.cnt \{ top: calc\(100% \+ 8px\);/);
  assert.match(block, /\.pod\.tight \.cnt \{ top: calc\(100% - 15px\);/);
});
