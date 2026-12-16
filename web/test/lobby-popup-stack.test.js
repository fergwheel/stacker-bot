// The lobby's table-settings popup (.stpop) must draw above the seat ring. Skins that blur the panel
// (backdrop-filter on .panel) make the panel a stacking context, so .stpop's own z-index only counts inside it;
// the panel itself has to be lifted above the ring that follows it in the page. node --test has no layout engine,
// so this checks the CSS that does it (the elementFromPoint check was run in a browser for the PR #10 review fix).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../client/${f}`, import.meta.url), "utf8");
const rules = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));

test("skins still blur the panel (the case this guards)", () => {
  const blurred = rules(read("skins.css")).filter((r) => /(^|[\s,])\.panel(?![\w.-])/.test(r.sel) && /backdrop-filter:\s*blur/.test(r.body));
  const skins = new Set(blurred.flatMap((r) => [...r.sel.matchAll(/data-skin="(\w+)"/g)].map((m) => m[1])));
  for (const k of ["casino", "pool", "moon", "beach"]) assert.ok(skins.has(k), `${k} no longer blurs .panel: recheck whether this test is still needed`);
});

test("the lobby panel is lifted above the seat ring", () => {
  const lift = rules(read("extras.css")).find((r) => r.sel.split(",").some((s) => s.trim() === ".lobbygrid > .panel"));
  assert.ok(lift, "no .lobbygrid > .panel rule in extras.css");
  assert.match(lift.body, /position:\s*relative/);
  const z = Number(lift.body.match(/z-index:\s*(\d+)/)?.[1]);
  assert.ok(z > 0, `.lobbygrid > .panel needs a positive z-index, got ${z}`);
});
