// QA for the patio anchoring (props one screen tall, lamp/shade fixed) and the review-as-its-own-screen at every width.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";

register("./qa-ui-hooks.mjs", import.meta.url);
const { handOverHtml } = await import("../client/render.js");
const over = { record: { hands: [["3c"], ["4d"], ["5h"]], numPlayers: 3 }, points: [2, 1, 0], scores: [2, 1, 0], matchWinner: null };
const handHtml = (extra = {}) => handOverHtml({ lobby: { code: "ABCD", target: 6, seats: [0, 1, 2].map((i) => ({ kind: "human", name: `p${i}` })), ready: [], readyNeeded: 1 }, over, seat: 0, ...extra });
const css = (f) => readFileSync(new URL(`../client/${f}`, import.meta.url), "utf8");
const style = css("style.css"), mobile = css("mobile.css"), skins = css("skins.css");

const bodyRule = style.match(/\nbody \{ background: (.*?)\} \/\* the lamp light/s)[1];
const topLevelLayers = (s) => { let d = 0, n = 1; for (const ch of s) { if (ch === "(") d++; else if (ch === ")") d--; else if (ch === "," && d === 0) n++; } return n; };

test("patio body: one background-attachment value per gradient layer (a mismatch repeats the list and fixes the wrong layer)", () => {
  const att = style.match(/background-attachment: ([^;]*);/)[1].split(",").map((s) => s.trim());
  const layers = topLevelLayers(bodyRule.slice(0, bodyRule.indexOf("position: relative")));
  assert.equal(att.length, layers);
  assert.deepEqual(att, ["fixed", "fixed", "scroll", "scroll", "scroll", "scroll", "fixed"]);
  assert.match(bodyRule.split(",")[0] + bodyRule, /radial-gradient\(70% 55% at 30% 45%/, "layer 0 is the lamp glow");
});

test("floor: pinned to the top and at most one screen tall, never taller than the body", () => {
  const m = style.match(/\.floor \{ ([^}]*) \}/)[1];
  assert.match(m, /position: absolute/);
  assert.match(m, /inset: 0 0 auto/);
  assert.match(m, /height: min\(100%, 100vh\)/);
  assert.match(m, /overflow: hidden/);
  assert.doesNotMatch(m, /bottom:/);
});

test("skins hide the floor outright, so the floor rules cannot leak into them", () => {
  assert.match(skins, /\[data-skin\] \.floor, \[data-skin\] \.mess \{ display: none; \}/);
});

test("review screen: site header / code chip hidden with no media query; popup rules are not fenced to narrow widths", () => {
  assert.match(mobile, /\nbody:has\(\.rvscreen\) header\.top, #screen:has\(\.rvscreen\) > \.topmeta \{ display: none; \}/);
  assert.doesNotMatch(mobile, /@media \(max-width: 1099px\) \{ body:has\(\.rvscreen\)/);
  assert.match(mobile, /\nbody:has\(\.rvscreen\) \{ overflow: hidden; \}/);
});

test("hand over while reviewing: bar has Back (data-act=review) and Ready; summary is inert; not reviewing = no screen, no inert", () => {
  const on = handHtml({ reviewing: true });
  assert.match(on, /<section class="rvscreen"[^>]*>.*?<button[^>]*class="btn ghost rvback"[^>]*data-act="review"/s);
  assert.match(on, /<section class="panel" inert>/);
  assert.match(on, /<div class="rvbar">.*data-act="nextHand"/s);
  const off = handHtml({ reviewing: false });
  assert.doesNotMatch(off, /rvscreen|inert|overgrid reveal reviewing/);
});

test("hand over: no matchMedia dependency left (works where matchMedia is absent or throws)", () => {
  const saved = globalThis.matchMedia;
  try {
    globalThis.matchMedia = () => { throw new Error("must not be called"); };
    assert.match(handHtml({ reviewing: true }), /inert/);
  } finally { globalThis.matchMedia = saved; }
});
