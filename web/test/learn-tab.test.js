// The Learn tab links the tutorial, except while you hold a seat (startTutorial would refuse: one table at a time).
import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "node:module";

register("./qa-ui-hooks.mjs", import.meta.url);
const { homeHtml } = await import("../client/render.js");

const links = (html) => [...html.match(/<div class="learn">[\s\S]*?<\/div>/)[0].matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
const base = { tab: "learn", err: {} };

test("learn tab: How to play, Tutorial, Practice; only How to play while holding a seat", () => {
  assert.deepEqual(links(homeHtml(base)), ["#howto", "#tutorial", "#scenario="]);
  assert.deepEqual(links(homeHtml({ ...base, banner: "<div>seat</div>" })), ["#howto"]);
});
