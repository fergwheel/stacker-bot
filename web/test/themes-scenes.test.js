// The backgrounds added after the first four: Light and Dark (plain, free), and the scene ones (Casino, Volcano, Moon,
// Pool), all seen from above. Catches a background with no look, no Locker tile or a missing scene file; the dart leaking
// out of Casino; a lava bubble that never animates; seats or the Pool bob losing their place on a re-render; and the two
// pile behaviours the scenes rely on: Casino's dart stays stuck in its cards, and the plays under the top carry the clock
// Pool sinks them by.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";

register("./qa-ui-hooks.mjs", import.meta.url);
const { tableHtml } = await import("../client/render.js");
const { BACKGROUNDS, ITEMS, LOOT } = await import("../client/cosmetics.js");
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const skins = read("client/skins.css"), locker = read("client/locker.css");

test("every background but Patio has a skin block and a Locker tile; each scene it names exists", () => {
  for (const [k] of BACKGROUNDS.filter(([k]) => k !== "patio")) {
    assert.match(skins, new RegExp(`\\[data-skin="${k}"\\] \\{ --bg: #`), `${k}: skin tokens`);
    assert.match(locker, new RegExp(`\\.sc-${k} \\{`), `${k}: Locker tile`);
    for (const m of skins.matchAll(new RegExp(`\\[data-skin="${k}"\\][^{]*\\{[^}]*url\\(/skins/([a-z-]+\\.svg)\\)`, "g")))
      assert.ok(existsSync(new URL(`../client/skins/${m[1]}`, import.meta.url)), `${k}: ${m[1]} exists`);
  }
  assert.ok(existsSync(new URL("../client/skins/dart.svg", import.meta.url)), "the dart landing's picture");
});

test("Light and Dark: free to everyone, so never crate loot, and no scene behind the page", () => {
  for (const k of ["light", "dark"]) {
    assert.equal(ITEMS.get(`bg:${k}`).rarity, "free");
    assert.ok(!LOOT.some((it) => it.id === `bg:${k}`));
    assert.doesNotMatch(skins, new RegExp(`\\[data-skin="${k}"\\]::after`), `${k} draws no scene`);
  }
  for (const k of ["casino", "volcano", "moon", "pool"]) assert.ok(LOOT.some((it) => it.id === `bg:${k}`), `${k} comes from crates`);
});

test("Casino's dart: rolled only while you wear Casino; ?playfx=dart forces it there and nowhere else", () => {
  const app = read("client/app.js");
  assert.match(app, /const SKIN_FX = \{ casino: \[\["dart", 0\.\d+\]\] \};/);
  assert.match(app, /const mine = \[\.\.\.\(SKIN_FX\[root\.dataset\.skin\] \?\? \[\]\), \.\.\.RARE_FX\];/);
  assert.match(app, /const forced = FORCE_FX\.filter\(\(k\) => mine\.some\(\(\[n\]\) => n === k\)\);/);
  assert.match(app, /for \(const \[k, p\] of mine\)/);
  // a dart play seen in another background (a friend's Casino threw it) is drawn as an ordinary play
  const css = read("client/extras.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const sels = css.match(/[^,{}]*\.play\.fx-dart[^,{}]*(?=[,{])/g);
  assert.ok(sels.length >= 7, "the dart's rules");
  for (const sel of sels) assert.match(sel, /\[data-skin="casino"\] \.play\.fx-dart/, sel.trim());
});

test("top-down scenes: Casino, Volcano and Moon are centred, not anchored to a horizon at the bottom", () => {
  for (const k of ["volcano", "moon"]) assert.match(skins, new RegExp(`\\[data-skin="${k}"\\]::after \\{[^}]*background-position: center;`), k);
  // Casino: a carpet tiled under everything, the roulette and the people on their own layer, pinned to the screen's corner and sides
  assert.match(skins, /\[data-skin="casino"\]::before \{[^}]*url\(\/skins\/casino\.svg\) 0 0 \/ \d+px repeat/);
  const room = skins.match(/\[data-skin="casino"\]::after \{([^}]*)\}/)[1];
  for (const part of [/casino-roulette\.svg\) right -/, /casino-blackjack\.svg\) left/, /casino-people-l\.svg\) left/, /casino-people-r\.svg\) right/, /will-change: transform/]) assert.match(room, part);
  // the tables share one scale (420 units to 38vh, as gen-topdown.mjs draws the strips' people for), so their people
  // match: the roulette is 420 tall, the blackjack 380; the roulette shows half its width
  // as room-edit.js reads them (url, side, x, top y, height, all in vh), and at the one scale the art's people are drawn
  // for (gen-topdown.mjs: a table's 420 units to 38vh against a strip's 1000 to 100vh), so everyone is the same size
  const h = Object.fromEntries([...room.matchAll(/url\(\/skins\/([a-z-]+)\.svg\) (?:left|right) -?[\d.]+vh top -?[\d.]+vh \/ auto ([\d.]+)vh no-repeat/g)].map((m) => [m[1], Number(m[2])]));
  assert.deepEqual(Object.keys(h), ["casino-roulette", "casino-blackjack", "casino-people-l", "casino-people-r", "casino-lamps-l", "casino-lamps-r"]);
  const unit = h["casino-roulette"] / 420, drawn = (100 / 1000) / (38 / 420);
  assert.ok(Math.abs(h["casino-blackjack"] / 380 / unit - 1) < 0.01, "the two tables at one scale");
  for (const k of ["casino-people-l", "casino-people-r", "casino-lamps-l", "casino-lamps-r"]) assert.ok(Math.abs(h[k] / 1000 / unit / drawn - 1) < 0.01, `${k} at the tables' scale`);
  // your hand's tray (the column's ::after, z-index -1) lies over the room, so the carpet and the room sit below it
  assert.match(skins, /\[data-skin="casino"\]::before \{[^}]*z-index: -3/); assert.match(room, /z-index: -2/);
  const tray = skins.match(/@supports \(anchor-name: --a\) \{([\s\S]*?)\n\}/)[1];
  assert.match(tray, /\.tablecol > \.handtop \{ anchor-name: --tray; \}/);
  assert.match(tray, /\.tablecol::after \{[^}]*z-index: -1;[^}]*top: calc\(anchor\(--tray top\)/);
  assert.match(read("client/skins/casino-roulette.svg"), /viewBox="0 0 300 420"/); assert.match(read("client/skins/casino-blackjack.svg"), /viewBox="0 0 260 380"/);
  // the empty space behind the Moon is not busy: its play buttons need no backing panel
  assert.doesNotMatch(skins.split("\n").find((l) => l.includes(".actions:not(.start)")), /"moon"/);
});

test("Volcano: still lava under, bubbles on their own layer over it, and every bubble's SMIL timing is valid", () => {
  assert.match(skins, /\[data-skin="volcano"\]::before \{[^}]*url\(\/skins\/volcano\.svg\)/);
  assert.match(skins, /\[data-skin="volcano"\]::after \{[^}]*url\(\/skins\/volcano-bubbles\.svg\)[^}]*will-change: transform/);
  const svg = ["volcano-bubbles", "casino-roulette", "casino-blackjack", "casino-people-l", "casino-people-r", "camp-flames", "camp-edge-l", "camp-edge-r"].map((f) => read(`client/skins/${f}.svg`)).join("");
  const anims = [...svg.matchAll(/<animate(?:Transform)? [^>]*values="([^"]+)" keyTimes="([^"]+)"/g)];
  assert.ok(anims.length > 20);
  // SMIL drops a linear animation whose keyTimes do not run 0..1 or do not pair with its values: the bubble would never show
  for (const [, v, kt] of anims) { const t = kt.split(";").map(Number); assert.equal(t.length, v.split(";").length); assert.equal(t[0], 0); assert.equal(t.at(-1), 1); }
});

test("seats: a chair behind each player at Casino and Volcano, each its own; Pool players bob on a phase kept across re-renders", () => {
  for (const k of ["casino", "volcano"]) assert.ok(existsSync(new URL(`../client/skins/seat-${k}.svg`, import.meta.url)), `seat-${k}.svg`);
  assert.match(skins, /html:root\[data-skin="volcano"\] \.ring \.pod \.av::before \{[^}]*url\(\/skins\/seat-volcano\.svg\)/);
  assert.match(skins, /html:root:is\(\[data-skin="casino"\], \[data-skin="volcano"\], \[data-skin="camp"\]\) \.ring \.pod \.av::before \{ display: block;[^}]*url\(\/skins\/seat-casino\.svg\)/);
  // Casino's seats stand back from the rail along the way out of the table render.js hands each seat
  assert.match(skins, /\[data-skin="casino"\] \{ --seatout: [\d.]+cqw; \}/);
  assert.match(skins, /html:root\[data-skin="casino"\] \.ring \.pod \{ margin-left: calc\(var\(--ux, 0\) \* var\(--seatout\)\); margin-top: calc\(var\(--uy, 0\) \* var\(--seatout\)\); \}/);
  // on a phone the seats are placed by mobile.css, which must carry the push back too, or the chairs clip the rail there
  const phone = read("client/mobile.css").match(/html:root:not\(\[data-cam\]\) \.tablecol \.ring \.pod \{([^}]*)\}/)[1];
  assert.match(phone, /margin-left: calc\(var\(--ux, 0\) \*[^;]*var\(--seatout, 0px\)/); assert.match(phone, /margin-top: calc\(var\(--uy, 0\) \* \(10px \+ var\(--seatout, 0px\)\)\)/); // top seat up, yours down, both clear of the rail
  const out = [...tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile: [], land: null }).matchAll(/--ux:(-?[\d.]+);--uy:(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.deepEqual(out.map(([x, y]) => [Math.round(x) + 0, Math.round(y) + 0]), [[0, 1], [-1, 0], [0, -1], [1, 0]], "you below, then round the table");
  // the bob's period in the CSS and the phase render.js hands each seat must agree, or a re-render jumps the bob
  const bob = skins.match(/\[data-skin="pool"\] \.ring \.pod \.av \{ animation: bob (\d+)s ease-in-out var\(--bph, 0ms\) infinite; \}/);
  assert.ok(bob, "the bob rule");
  const pods = [...tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile: [], land: null }).matchAll(/--bph:(-?\d+)ms/g)].map((m) => Number(m[1]));
  assert.equal(pods.length, n);
  for (const b of pods) assert.ok(b <= 0 && b > -Number(bob[1]) * 1000, `--bph ${b} within one ${bob[1]}s period`);
  assert.equal(new Set(pods).size, n, "each seat bobs on its own beat");
});

const n = 4;
const lobby = { code: "ABCD", phase: "hand", host: 0, numPlayers: n, numDecks: 1, target: 6, moveSecs: 0, botWait: "1", rated: false, scores: Array(n).fill(0),
  seats: Array.from({ length: n }, (_, i) => ({ kind: i === 0 ? "human" : "bot", name: i === 0 ? "Host" : "", connected: true, agent: null })) };
const st = { seat: 0, turn: 0, hand: [17], hands: null, table: { cards: [40], pattern: { kind: "single" } }, tableSeat: 2, finishOrder: [], passed: Array(n).fill(false),
  cardsLeft: [1, 3, 3, 3], history: [], timeLeft: null, numDecks: 1 };
const plays = (html) => [...html.matchAll(/<div class="(play[^"]*)" style="([^"]*)"/g)].map((m) => ({ cls: m[1], style: m[2] }));
const pile = [{ seat: 1, cards: [9], fx: "dart" }, { seat: 3, cards: [20], fx: "spin" }, { seat: 2, cards: [40], fx: "dart" }];

test("pile: a dart stays on its play landed or not; any other landing only while the top play lands", () => {
  const landing = plays(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile, land: 300 }));
  assert.deepEqual(landing.map((p) => p.cls), ["play old fx-dart", "play old", "play top land fx-dart"]);
  const settled = plays(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile, land: null }));
  assert.deepEqual(settled.map((p) => p.cls), ["play old fx-dart", "play old", "play top fx-dart"]);
});

test("pile: the plays under the top carry its landing clock as --sk (Pool sinks them by it); none once it has landed", () => {
  const landing = plays(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile, land: 300 }));
  for (const p of landing.slice(0, -1)) { assert.match(p.style, /--sk:300ms/); assert.doesNotMatch(p.style, /--el|--fx/); }
  assert.match(landing.at(-1).style, /--el:300ms/); assert.doesNotMatch(landing.at(-1).style, /--sk/);
  const settled = plays(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile, land: null }));
  for (const p of settled) assert.doesNotMatch(p.style, /--sk|--el/);
  // Pool counts depth from the end of the pile, so the milk drawn first in it never shifts a play's depth
  assert.match(skins, /\[data-skin="pool"\] \.pile > \.play\.old:nth-last-child\(3\) \{ --k: 2; \}/);
});

test("Campfire: a log under every player, and a finished trick's cards burn while it is held, resuming on a re-render", () => {
  assert.match(skins, /html:root\[data-skin="camp"\] \.ring \.pod \.av::before \{[^}]*url\(\/skins\/seat-log\.svg\)/);
  assert.match(skins, /html:root:is\([^)]*\[data-skin="camp"\][^)]*\) \.ring \.pod \.av::before \{[^}]*display: block/, "the shared seat rule shows it");
  // the burn: only while the table is handed a burn clock, and it runs from that clock
  const pileOf = (html) => html.match(/<div class="(pile[^"]*)"( style="([^"]*)")?>/);
  const burning = pileOf(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile, land: null, burn: 420 }));
  assert.equal(burning[1], "pile burn"); assert.equal(burning[3], "--bel:420ms");
  const still = pileOf(tableHtml({ lobby, st, selected: new Set(), canPlay: true, canPass: false, pile, land: null }));
  assert.equal(still[1], "pile"); assert.equal(still[2], undefined);
  assert.match(skins, /\[data-skin="camp"\] \.pile\.burn \.play \.card \{[^}]*animation: cardburn[^}]*animation-delay: calc\([^)]*- var\(--bel, 0ms\)\)/);
  // app.js hands the clock over only while a finished trick is held, and the burn ends inside that hold
  const app = read("client/app.js");
  assert.match(app, /burn: !ending && !st\.table && performance\.now\(\) < S\.holdUntil \? performance\.now\(\) - \(S\.holdUntil - HOLD_MS\) : null/);
  const hold = Number(app.match(/const HOLD_MS = (\d+);/)[1]);
  const delay = Number(skins.match(/\.pile\.burn \.play \.card \{[^}]*animation: cardburn ([\d.]+)s[^}]*calc\(([\d.]+)s/).slice(1).reduce((a, b) => Number(a) + Number(b)) * 1000);
  assert.ok(delay <= hold, `the burn (${delay}ms) is over before the trick clears (${hold}ms)`);
  // Casino's controls sit on its felt tray, unshaded; the Campfire's busy ground still backs them
  const busy = skins.match(/\[data-skin\]:is\(([^)]*)\) \.actions:not\(\.start\)/)[1];
  assert.match(busy, /"camp"/); assert.doesNotMatch(busy, /"casino"/);
});
