// Full-art face-card themes: the art covers the whole face, not just the middle. card-art.js hands these themes here.
// Layout (every card of a full-art theme): the suit's soft tint; a sunburst of rays from the card's centre, fading
// outward (on a 2 the rays turn and a holo foil shifts over the face); a faint band down each side; the card's name up
// the left side and down the right, so it shows in a fanned hand; and a double-ended picture: the top half is drawn
// once and again turned round the centre (30,42), split by a diagonal. Pieces that cross the middle are drawn whole,
// once ("back" under the halves, "front" over them), and are symmetric about the centre, so the halves join like an
// ambigram. The corner indexes are cards-svg.js's own, in the classic places and colours. All in card units (60×84).
// Pure, except that the first full-art card drawn in a page adds one hidden <svg id="ca-defs"> to the body: the
// gradients, ray fade and card clip live there once (a gradient inside a hidden card would not paint).
import { themeOf } from "./cosmetics.js";

const r2 = (n) => Math.round(n * 100) / 100;
const pt = (cx, cy, R, deg) => [r2(cx + R * Math.cos(deg * Math.PI / 180)), r2(cy + R * Math.sin(deg * Math.PI / 180))];
const RED = (s) => s >= 2;

// Traditional court colours, plus the few natural tones the pictures need.
const COL = { Y: "#e9b93f", R: "#c8443a", B: "#2f5ea8", K: "#2e2c33", W: "#f6efe0", T: "#c98f4a", Tk: "#8a5530", Tl: "#e3b56f", G: "#5f9a4a", Gd: "#3d6b34", V: "#8a5cb8", Lb: "#9fc3e8",
  S: "#cdd1d8", Sd: "#9aa1ad", O: "#e8893a", Gl: "#94c35a", Br: "#6b4226", Pb: "#8ab8e8", Pd: "#4f7fb8", Ash: "#9a9590", N: "#24396b",
  Am: "#d0842a", Cr: "#d9b98a", Wt: "#a9d3ef", Bg: "#f1f5fa", Rl: "#e8857c", Mr: "#8a2a35", Md: "#5f1d27" };
const SW = .85, LW = .7; // outline and detail line widths: nothing thinner reads at hand size

// Shapes: P filled path, L line, C circle, E ellipse, grp a group with a class. o: { at: "back" | "front", bare
// (no outline), w (line width), dash, tf (transform) }.
const P = (d, k, o) => ({ t: "p", d, k, ...o }), L = (d, k, o) => ({ t: "l", d, k, ...o });
const C = (cx, cy, r, k, o) => ({ t: "c", cx, cy, r, k, ...o }), E = (cx, cy, rx, ry, k, o) => ({ t: "e", cx, cy, rx, ry, k, ...o });
const grp = (cls, items, o) => ({ t: "g", cls, items, ...o });
const BACK = { at: "back" }, FRONT = { at: "front" };
const star = (x, y, r, k) => P(`M${x} ${y - r}L${r2(x + r * .28)} ${r2(y - r * .28)}L${x + r} ${y}L${r2(x + r * .28)} ${r2(y + r * .28)}L${x} ${y + r}L${r2(x - r * .28)} ${r2(y + r * .28)}L${x - r} ${y}L${r2(x - r * .28)} ${r2(y - r * .28)}Z`, k);
const hexPath = (cx, cy, R, rot = 0) => "M" + Array.from({ length: 6 }, (_, i) => pt(cx, cy, R, rot + i * 60).join(" ")).join("L") + "Z";
// A leaf from its base to its tip, w wide each side; and its midrib with two pairs of side veins.
function leaf(x0, y0, x1, y1, w) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len * w, ny = dx / len * w;
  const p = (t, s) => `${r2(x0 + dx * t + nx * s)} ${r2(y0 + dy * t + ny * s)}`;
  return `M${x0} ${y0}C${p(.25, 1.25)} ${p(.7, 1.1)} ${x1} ${y1}C${p(.7, -1.1)} ${p(.25, -1.25)} ${x0} ${y0}Z`;
}
function veins(x0, y0, x1, y1, w) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len * w, ny = dx / len * w;
  const p = (t, s = 0) => `${r2(x0 + dx * t + nx * s)} ${r2(y0 + dy * t + ny * s)}`;
  return `M${p(.12)}L${p(.86)}` + [.35, .6].map((t) => `M${p(t)}L${p(t + .16, .62)}M${p(t)}L${p(t + .16, -.62)}`).join("");
}
// The ayahuasca vine: two woody strands winding round each other, symmetric about the centre.
const strand = (sign) => "M" + Array.from({ length: 35 }, (_, i) => { const y = 25 + i; return `${r2(30 + sign * 3.2 * Math.sin((y - 42) * Math.PI / 8))} ${y}`; }).join("L");

// ---- the Substances ♥ Psychedelics cards (top half; see the layout note above) ----
// A dried magic mushroom's cap, its stem's top at (x,y), tipped by deg: a bell with a pointed top, darker there,
// wrinkled, the rim wavy and curled under.
const cap = (x, y, deg) => { const o = { tf: `translate(${x} ${y}) rotate(${deg})` }; return [
  P("M-5.6 .6Q-4.2 1.8-2.8 .8Q-1.4 2 0 1Q1.4 2.1 2.8 .9Q4.2 1.9 5.6 .5C6.2-3 3.6-6.4 1.4-7.6Q0-9.4-1.4-7.6C-3.6-6.4-6.2-3-5.6 .6Z", "T", o),
  P("M-2.6-6.4C-1.7-7-1.1-7.9 0-7.9C1.1-7.9 1.7-7 2.6-6.4C1.4-5.6-1.4-5.6-2.6-6.4Z", "Tk", { ...o, bare: true }),
  L("M-4.9 .2Q-2.4-.9 0-.5Q2.4-.9 4.9 .1", "Tk", { ...o, w: .9 }),
  L("M-1.8-5.2Q-3.4-3-3.6-1.2M1.6-5.2Q3.2-3 3.4-1M0-5.4V-2", "Tk", o),
  L("M-4.4-3.2Q-3.8-5.2-2.4-6.2", "Tl", { ...o, w: .9 }),
]; };
// A stem from a cap at (x,y), through the centre, to the cap's turned-round twin: wavy, the same both ways round.
function stemPts(x, y, a = 0, b = 1) {
  const dx = x - 30, dy = y - 42, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
  return "M" + Array.from({ length: 25 }, (_, i) => { const t = a + (b - a) * i / 24, w = .9 * Math.sin(Math.PI * 1.5 * t);
    return `${r2(30 + dx * t + nx * w)} ${r2(42 + dy * t + ny * w)}`; }).join("L");
}
const STEMS = [[21.9, 20.5], [38.6, 21.9], [30, 14]];
const SHROOMS = [
  // Three dried mushrooms, their stems crossing in the middle into the three turned round below.
  ...STEMS.map(([x, y]) => L(stemPts(x, y, -1), "K", { at: "back", w: 3.3 })),
  ...STEMS.map(([x, y]) => L(stemPts(x, y, -1), "W", { at: "back", w: 1.7 })),
  ...STEMS.map(([x, y]) => L(stemPts(x, y, .2, .5), "B", { w: .8 })),
  ...cap(21.4, 19.6, -28), ...cap(39, 21, 26), ...cap(30, 13, 0),
  star(18.4, 6.6, 1.6, "R"), star(41.6, 6.6, 1.6, "B"),
];

const sheetGrid = Array.from({ length: 4 }, (_, i) => { const t = (i + 1) / 5, a = 14 * t;
  return `M${r2(30 - a)} ${r2(28 + a)}L${r2(44 - a)} ${r2(42 + a)}M${r2(30 + a)} ${r2(28 + a)}L${r2(16 + a)} ${r2(42 + a)}`; }).join("");
const ACID = [
  // A blotter sheet across the middle, perforated, printed with an eye; a dropper above lets fall a drop.
  P("M30 28L44 42L30 56L16 42Z", "W", BACK),
  L(sheetGrid, "K", { at: "back", w: .6, dash: ".9 .8" }),
  P("M20.4 42C24 37.2 36 37.2 39.6 42C36 46.8 24 46.8 20.4 42Z", "Y", BACK),
  C(30, 42, 4, "B", BACK), C(30, 42, 1.7, "K", BACK),
  C(31.3, 40.7, .75, "W", { at: "back", bare: true }), C(28.7, 43.3, .75, "W", { at: "back", bare: true }),
  L("M30 35.6V33.8M24.2 37.4L23 35.8M35.8 37.4L37 35.8M30 48.4V50.2M24.2 46.6L23 48.2M35.8 46.6L37 48.2", "R", BACK),
  P("M26.4 9C26.4 5 28 3.6 30 3.6C32 3.6 33.6 5 33.6 9V12.4H26.4Z", "R"),
  L("M28 6.6C28.2 5.8 28.6 5.3 29.2 5.1", "W"),
  P("M25.6 12.4H34.4V14.6H25.6Z", "Y"),
  P("M27.2 14.6H32.8V21.4L30.9 25.6H29.1L27.2 21.4Z", "W"),
  P("M27.9 17.8H32.1V21.2L30.6 24.6H29.4L27.9 21.2Z", "Lb", { bare: true }),
  P("M30 27.4C31.4 29.4 31.8 30.4 31.8 31.2C31.8 32.4 31 33.2 30 33.2C29 33.2 28.2 32.4 28.2 31.2C28.2 30.4 28.6 29.4 30 27.4Z", "Lb"),
  L("M26.4 28.4L27.2 29.8M33.6 28.4L32.8 29.8", "K"),
  star(19.6, 11, 2.2, "R"), star(40.4, 11, 2.2, "R"), star(20.4, 24, 1.6, "B"), star(39.6, 24, 1.6, "B"),
];

const SALVIA = [
  // A sprig: big opposite leaves, a flower spike of white flowers in violet cups; the middle node's four leaves make an X.
  P("M29.1 5H30.9V42H29.1Z", "G"),
  P(leaf(30, 42, 17.2, 34.6, 4.2), "G"), L(veins(30, 42, 17.2, 34.6, 4.2), "Gd"),
  P(leaf(30, 42, 42.8, 34.6, 4.2), "G"), L(veins(30, 42, 42.8, 34.6, 4.2), "Gd"),
  P(leaf(30, 25, 18.6, 19.4, 3.4), "G"), L(veins(30, 25, 18.6, 19.4, 3.4), "Gd"),
  P(leaf(30, 25, 41.4, 19.4, 3.4), "G"), L(veins(30, 25, 41.4, 19.4, 3.4), "Gd"),
  P("M27.8 12.2C26.4 10.8 24.6 10.6 23.2 11.8C24.6 12 25.8 12.8 27 13.8Z", "W"), E(28.6, 13.4, 1.2, 1.9, "V"),
  P("M32.2 9C33.6 7.6 35.4 7.4 36.8 8.6C35.4 8.8 34.2 9.6 33 10.6Z", "W"), E(31.4, 10.2, 1.2, 1.9, "V"),
  P("M28 6C26.8 4.8 25.2 4.6 24 5.6C25.2 5.8 26.2 6.4 27.2 7.4Z", "W"), E(28.8, 7, 1.1, 1.7, "V"),
  E(30, 4.2, 1.2, 1.8, "V"),
  P("M29.1 34H30.9V50H29.1Z", "G", { at: "front", bare: true }), L("M29.1 34V50M30.9 34V50", "K", { at: "front", w: SW }),
  star(19.4, 9.6, 2, "R"), star(40.6, 14.6, 1.8, "B"),
];

const AYAHUASCA = [
  // A clay bowl of the brew, steam curling up; the vine winds down from it through the middle to the other bowl.
  L(strand(1), "K", { at: "back", w: 3.4 }), L(strand(1), "Tk", { at: "back", w: 1.9 }),
  L(strand(-1), "K", { at: "back", w: 3.4 }), L(strand(-1), "Tk", { at: "back", w: 1.9 }),
  P(leaf(30.4, 33, 19.2, 30.4, 2.6), "G"), L(veins(30.4, 33, 19.2, 30.4, 2.6), "Gd"),
  P(leaf(29.6, 30, 40.6, 26.6, 2.4), "G"), L(veins(29.6, 30, 40.6, 26.6, 2.4), "Gd"),
  P("M26.4 26.4H33.6L32.8 28.6H27.2Z", "R"),
  P("M19.4 15.6C19.4 22.4 24 27 30 27C36 27 40.6 22.4 40.6 15.6Z", "R"),
  L("M21.6 19.4L23.7 22L25.8 19.4L27.9 22L30 19.4L32.1 22L34.2 19.4L36.3 22L38.4 19.4", "Y"),
  E(30, 15.6, 10.6, 2.6, "Tk"),
  L("M25 15C26.8 14.3 28.8 14.1 30.6 14.2", "Y"),
  L("M25.6 11.4C24 9.6 26.8 8.2 25.4 6M30 11.2C28.6 9 31.6 7.6 30 4.8M34.4 11.4C33 9.4 35.8 8.2 34.6 6", "V"),
  star(18.4, 8, 2, "R"), star(41.6, 8, 2, "R"),
];

const DMT = [
  // A vape cart, clouds rolling off its tip, screwed into one coupling with the other cart, inside a sacred hexagon.
  L(hexPath(30, 42, 13.5, 30), "R", BACK), L(hexPath(30, 42, 8.4), "B", BACK),
  star(19.4, 25, 2, "B"), star(40.6, 25, 2, "B"),
  P("M24.4 32.4H35.6L35.2 39.4H24.8Z", "B"), L("M25.4 34.8H34.6M25.5 37.2H34.5", "Y"),
  P("M24 19.4H36V32.4H24Z", "W"),
  P("M24.8 22.6C26.6 21.8 33.4 21.8 35.2 22.6V31.6H24.8Z", "Y", { bare: true }),
  P("M25.8 23.6H27.4V30.6H25.8Z", "W", { bare: true }),
  P("M29 19.4H31V31.6H29Z", "R"),
  P("M24.6 17.2H35.4V19.4H24.6Z", "B"),
  P("M26.2 12.2C26.2 10.8 27.2 10.2 28.4 10.2H31.6C32.8 10.2 33.8 10.8 33.8 12.2L34.2 17.2H25.8Z", "K"), L("M28 12.4L28.2 15.6", "W"),
  grp("fx2 fx2-full", [grp("puff", [
    P("M21.4 12.4C18.6 12.6 17.4 10 19.2 8.6C18.6 6.2 21.4 4.8 23.2 6C23.8 3.6 27.4 2.8 28.8 4.8C30 2.6 34 2.6 35 5C36.8 3.8 39.6 5 39.2 7.4C41.6 7.6 42.6 10.4 40.6 11.8C40.6 13.4 38.6 14 37.4 13H33.6V12.6H26.4C26 13.6 23 13.8 21.4 12.4Z", "W"),
    L("M23.6 9.4C24.6 8.4 26 8.2 27 8.8M31.8 7.8C33 7 34.4 7.2 35.2 8.2M36.6 11C37.2 10.4 38 10.2 38.8 10.4", "Lb"),
  ])]),
  P("M25.4 39.4H34.6V44.6H25.4Z", "K", FRONT), L("M26.6 41.1H33.4M26.6 42.9H33.4", "Y", FRONT),
];

// ---- helpers for the other suits ----
// A w×h rect centred on (cx,cy), turned deg; a band from (x0,y0) to (x1,y1), w0 wide at its start and w1 at its end.
function rr(cx, cy, w, h, deg = 0) {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  return "M" + [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const x = a * w / 2, y = b * h / 2; return `${r2(cx + x * c - y * s)} ${r2(cy + x * s + y * c)}`; }).join("L") + "Z";
}
function seg(x0, y0, x1, y1, w0, w1 = w0) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
  const q = (x, y, w) => [`${r2(x + nx * w / 2)} ${r2(y + ny * w / 2)}`, `${r2(x - nx * w / 2)} ${r2(y - ny * w / 2)}`];
  const [a, b] = q(x0, y0, w0), [c, d] = q(x1, y1, w1);
  return `M${a}L${c}L${d}L${b}Z`;
}
// A straight line l long through (cx,cy) at deg; a line with an ink edge (the ink w + 1.5 wide under the colour).
const LN = (cx, cy, l, deg) => { const [x0, y0] = pt(cx, cy, l / 2, deg + 180), [x1, y1] = pt(cx, cy, l / 2, deg); return `M${x0} ${y0}L${x1} ${y1}`; };
const ol = (d, k, w, o = {}) => [L(d, "K", { ...o, w: w + 1.5 }), L(d, k, { ...o, w })];
// Shapes drawn in their own coordinates, then moved into place by tf.
const place = (shapes, tf, o = {}) => shapes.map((sh) => ({ ...sh, ...o, tf: sh.tf ? `${tf} ${sh.tf}` : tf }));
// A polyline through f(t) for t from a to b.
const curve = (f, a = -1, b = 1, n = 32) => "M" + Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n).map(r2).join(" ")).join("L");
// A star of n points (R out, r in); with n even it looks the same turned round.
const starN = (cx, cy, R, r, n, rot = -90) => "M" + Array.from({ length: n * 2 }, (_, i) => pt(cx, cy, i % 2 ? r : R, rot + i * 180 / n).join(" ")).join("L") + "Z";
// A snowflake: six arms, each with a pair of branches.
const flake = (cx, cy, r) => Array.from({ length: 6 }, (_, i) => { const a = i * 60, [x, y] = pt(cx, cy, r, a), [mx, my] = pt(cx, cy, r * .58, a);
  const [ax, ay] = pt(mx, my, r * .32, a - 45), [bx, by] = pt(mx, my, r * .32, a + 45); return `M${cx} ${cy}L${x} ${y}M${mx} ${my}L${ax} ${ay}M${mx} ${my}L${bx} ${by}`; }).join("");
// A cannabis fan leaf from the top of its stem (x,y), s long, pointing deg: seven leaflets, the longest in the middle.
const potLeaf = (x, y, s, deg = -90, o = {}) => [[82, .4, .1], [-82, .4, .1], [52, .64, .13], [-52, .64, .13], [25, .84, .15], [-25, .84, .15], [0, 1, .17]]
  .map(([da, l, w]) => { const [tx, ty] = pt(x, y, s * l, deg + da); return P(leaf(x, y, tx, ty, s * w), "G", o); });
// A bud: three bumps and a few orange hairs.
const bud = (x, y, s = 1) => [C(r2(x - 1.1 * s), r2(y + .4 * s), r2(1.3 * s), "Gl"), C(r2(x + 1.1 * s), r2(y + .4 * s), r2(1.3 * s), "Gl"), C(x, r2(y - .7 * s), r2(1.4 * s), "Gl"),
  L(`M${r2(x - 1.5 * s)} ${y}l.8-.6M${r2(x + .3 * s)} ${r2(y - 1 * s)}l.7.5M${r2(x + 1 * s)} ${r2(y + .8 * s)}l.6-.7`, "O")];
// A pair of shapes: one, and the same turned round the centre (for pieces in the middle).
const twin = (mk, list, ...extra) => list.flatMap(([x, y, ...rest]) => [mk(x, y, ...rest, ...extra), mk(r2(60 - x), r2(84 - y), ...rest, ...extra)]);
const dot = (x, y, r, k, o) => C(x, y, r, k, o);

// ---- ♠ Beers ----
// A drink can centred on x, its rim at yt and its base at yb, w wide: silver neck and base, the label colour between.
const can = (x, yt, yb, w, col) => { const h = w / 2, X = (d) => r2(x + d);
  return [
    P(`M${X(-h + 1.5)} ${yt}H${X(h - 1.5)}L${X(h)} ${r2(yt + 2.6)}V${r2(yb - 1.6)}L${X(h - 1.2)} ${yb}H${X(-h + 1.2)}L${X(-h)} ${r2(yb - 1.6)}V${r2(yt + 2.6)}Z`, "S"),
    P(`M${X(-h)} ${r2(yt + 2.6)}H${X(h)}V${r2(yb - 1.6)}H${X(-h)}Z`, col),
    P(`M${X(-h + 1.1)} ${r2(yt - .8)}H${X(h - 1.1)}V${r2(yt + .4)}H${X(-h + 1.1)}Z`, "Sd"),
  ]; };
const NATTY = [
  // An ice beer can standing on a snowflake in the middle, which joins it to the can turned round; ice cubes by it.
  P(rr(19.6, 32.2, 4.6, 4.6, 14), "Lb"), L("M18.4 31L19.8 30.6", "W"), P(rr(40.6, 29.4, 4, 4, -18), "Lb"), L("M39.6 28.2L40.8 28.6", "W"),
  ...can(30, 8.4, 34.8, 14, "N"),
  P("M23 16.6H37V26.4H23Z", "Lb"), ...ol(flake(30, 21.5, 3.4), "W", .9),
  L("M25 12.6V15.2M25 27.8V32.6", "W", { w: .9 }),
  ...ol(flake(30, 42, 6.8), "W", 1.3, FRONT), C(30, 42, 1.5, "Lb", FRONT),
  star(18.6, 8.6, 1.6, "R"), star(41.4, 9.6, 1.6, "B"),
];
const BUSCH_RIDGE = [[16.6, 42.4], [19.8, 37.6], [22.6, 40.2], [26, 35.4], [29.4, 39.4], [32.6, 34.6], [36.2, 39], [39.4, 36.4], [43.4, 41.6]];
// Snow on each peak of a ridge: 40% down each side, a zigzag hem.
const snowcaps = (pts) => { let d = ""; for (let i = 1; i < pts.length - 1; i += 2) {
  const [px, py] = pts[i], [lx, ly] = pts[i - 1], [rx, ry] = pts[i + 1], a = [px + (lx - px) * .4, py + (ly - py) * .4], b = [px + (rx - px) * .4, py + (ry - py) * .4];
  const q = (t, dy) => `${r2(a[0] + (b[0] - a[0]) * t)} ${r2(a[1] + (b[1] - a[1]) * t + dy)}`;
  d += `M${px} ${py}L${r2(a[0])} ${r2(a[1])}L${q(1 / 3, -1)}L${q(2 / 3, .2)}L${r2(b[0])} ${r2(b[1])}Z`; } return d; };
const pine = (x, y, h) => P(`M${x} ${r2(y - h)}L${r2(x + h * .3)} ${r2(y - h * .45)}H${r2(x + h * .16)}L${r2(x + h * .38)} ${y}H${r2(x - h * .38)}L${r2(x - h * .16)} ${r2(y - h * .45)}H${r2(x - h * .3)}Z`, "Gd");
// A bass in its own coordinates, nose to the right.
const FISH = [
  P("M-4.2 0L-6.6-2.4L-6.2 0L-6.6 2.4Z", "Gl"), P("M-1.6-2.3L.4-3.6L1.4-2.4Z", "Gd"),
  P("M-4.4 0C-2.6-2.8 1.6-3 3.9-.7C4.5-.1 4.5.4 3.9.9C1.6 2.9-2.6 2.7-4.4 0Z", "Gl"),
  P("M-3.8.5C-1.6 1.9 1.8 2 3.6 1C1.6 2.6-2.2 2.6-3.8.5Z", "W", { bare: true }),
  L("M1.3-1.5Q.6 0 1.3 1.5", "Gd"), C(2.6, -.5, .45, "K", { bare: true }),
];
const BUSCH = [
  // A light beer can, mountains and a jumping fish on it, by a lake in the middle with pines on the shore.
  E(30, 42, 13.4, 5, "Lb", BACK), L("M20.6 41.2H26.6M33.4 42.8H39.4M24.4 44.4H28.4M31.6 39.6H35.6", "W", { at: "back", w: .9 }),
  pine(18.6, 39.6, 7.4), pine(21.6, 38.4, 5.4),
  ...can(30, 8, 36, 13.6, "B"),
  P("M23.2 12.2H36.8V15.4H23.2Z", "W"), L("M26 13.8H34", "B", { w: 1.1 }),
  P("M23.2 31V28L26.4 23L28.6 25.8L31.4 20.4L34.4 25L36.8 22.4V31Z", "W", { bare: true }),
  L("M23.2 28L26.4 23L28.6 25.8L31.4 20.4L34.4 25L36.8 22.4M23.2 31H36.8", "K"),
  ...place(FISH, "translate(30.2 18.4) rotate(-18) scale(.92)"),
  L("M24.8 16.8V19.6", "W", { w: .9 }),
  star(18.8, 9.4, 1.6, "R"), star(41.2, 9.4, 1.6, "B"),
];
const COORS_CAN = [
  // In its own coordinates: the rim at the origin, the can running 24 down from it.
  ...can(0, 0, 24, 12.4, "S"),
  P("M-6.2 5H6.2V7.6H-6.2Z", "R"),
  P("M-6.2 19.8V17.4L-3 12.4L-.8 15.2L2.2 10.2L6.2 16.4V19.8Z", "B"), P("M.8 12.5L2.2 10.2L3.7 12.4L2.7 12L1.7 12.8Z", "W", { bare: true }),
  L("M-4.3 9V21.6", "W", { w: .9 }),
];
// A drop of beer, its tip up (place turns it so the tip trails back toward where it flew from).
const DROP = [P("M0-1.8C.85-.6 1.1 0 1.1.5A1.1 1.1 0 0 1-1.1.5C-1.1 0-.85-.6 0-1.8Z", "Am")];
const COORS = [
  // Two silver cans touching rims in the middle, a toast, beer splashing off where they meet (drawn once).
  ...place(COORS_CAN, "translate(28.2 42.22) rotate(165)"),
  ...twin((x, y, s) => place(DROP, `translate(${x} ${y}) rotate(${r2(Math.atan2(42 - y, 30 - x) * 180 / Math.PI + 90)}) scale(${s})`, FRONT),
    [[35.8, 36.6, 1], [38.6, 40.2, .8], [33, 34.4, .75], [37.8, 33.2, .6]]).flat(),
  star(41.4, 29.4, 1.5, "R"), star(17.8, 35, 1.4, "B"), star(19.4, 8.6, 1.6, "R"),
];
const SAPPORO = [
  // A tall silver can with a red star, standing on a gold star medallion that joins it to the other can.
  ...can(30, 6.6, 33.6, 12.4, "S"),
  P("M23.8 11H36.2V14H23.8Z", "K"),
  P(starN(30, 21.6, 4.8, 2, 5), "R"), P(starN(30, 21.8, 2.9, 1.2, 5), "Y", { bare: true }),
  P("M23.8 27.8H36.2V29.4H23.8Z", "Y"), L("M25.6 15.6V26.4", "W", { w: .9 }),
  C(30, 42, 7.8, "Y", FRONT), C(30, 42, 6.1, "R", FRONT), P(starN(30, 42, 5, 2.2, 10), "Y", FRONT),
  star(18.8, 9.4, 1.6, "R"), star(41.2, 9.4, 1.6, "B"), star(19.2, 28.6, 1.4, "B"), star(40.8, 28.6, 1.4, "R"),
];
// A cow in its own coordinates, standing on y = 0, facing right.
const COW_ON_LABEL = [
  L("M-2.9-1.7V0M-1.7-1.7V0M1.7-1.7V0M2.9-1.7V0", "K", { w: .9 }), L("M-4-4Q-5-3.4-4.8-2.2", "K"),
  P("M-3.6-4.8H3.4Q4.1-4.8 4.1-4.1V-2.4Q4.1-1.5 3.2-1.5H-3.2Q-4.1-1.5-4.1-2.4V-4.1Q-4.1-4.8-3.6-4.8Z", "W"),
  E(-1.8, -3.4, 1.1, .8, "K", { bare: true }), E(1.6, -4, .8, .5, "K", { bare: true }), E(.2, -2.2, .6, .4, "K", { bare: true }),
  L("M4.2-5.8L3.6-6.6M5.4-5.8L5.8-6.6", "Tl", { w: .8 }),
  E(5, -4.6, 1.5, 1.3, "W"), E(5.9, -4.1, .9, .7, "Rl"), C(4.7, -5, .3, "K", { bare: true }),
];
const COW = [
  // A farmhouse ale with a cow on its label, foam spilling out (it puffs up when the 2 lands); a cow-print oval in the middle.
  E(30, 42, 11.6, 5.4, "W", FRONT),
  ...twin((x, y, rx, ry, deg, o) => E(x, y, rx, ry, "K", { ...o, tf: `rotate(${deg} ${x} ${y})` }), [[24.4, 41, 2.2, 1.4, -12], [33.6, 39.6, 1.6, 1.1, 18], [38.4, 42.4, 1.2, .9, 0], [29.2, 44, 1.3, .9, 14]], { at: "front", bare: true }),
  P("M27.8 10.4H32.2V14.6C32.2 16.6 36 18 36 21.4V34.2Q36 35.6 34.6 35.6H25.4Q24 35.6 24 34.2V21.4C24 18 27.8 16.6 27.8 14.6Z", "Br"),
  P("M27.8 12.6H32.2V14H27.8Z", "R"),
  P("M24 22.4H36V31.8H24Z", "W"), P("M24 30H36V31.8H24Z", "G"),
  ...place(COW_ON_LABEL, "translate(28.5 30.1) scale(1.06)"),
  L("M25.4 32.8V34.4M25.4 19.6V21.4", "Tl", { w: .9 }),
  P("M27.4 8H32.6V11.2H27.4Z", "Y"),
  grp("fx2 fx2-full", [grp("puff", [
    P("M32 8.8V12.4Q32 13.4 32.8 13.4Q33.6 13.4 33.6 12.4V8.8Z", "W"),
    P("M25.4 8.8C23.4 8.6 23.2 6 25.2 5.6C25.4 3.6 27.8 3 28.8 4.4C29.6 2.8 32 3 32.4 4.8C34.2 4.4 35.8 6.2 34.8 7.6C35.4 8.8 34.2 9.8 32.8 9.4H27.4C26.6 9.6 25.8 9.4 25.4 8.8Z", "W"),
  ])]),
  star(19, 12, 1.6, "R"), star(41, 12, 1.6, "B"),
];

// ---- ♣ Weed ----
const JD = [-.33, -.944], JN = [.944, -.33], JA = -19.27; // the joint's way up-left, its across, and the across's angle
const jp = (t, n = 0) => [r2(30 + JD[0] * t + JN[0] * n), r2(42 + JD[1] * t + JN[1] * n)];
const JOINT = [
  // A joint, lit, smoke curling off; its roach (the rolled card filter) is the middle, so it is one joint lit at both ends.
  ...potLeaf(36.8, 31, 14), L("M36.8 31L36.2 35.4", "Gd", { w: 1.1 }),
  P(seg(...jp(3.5), ...jp(26), 3.6, 6.2), "W"),
  L(`M${jp(8, 1.2).join(" ")}L${jp(23, 2.4).join(" ")}`, "Sd", { w: .7 }),
  P(seg(...jp(26), ...jp(28.2), 6.2, 5), "Ash"), L(LN(...jp(26), 5.8, JA), "O", { w: 1.3 }),
  ...ol("M20.4 14.2C18 12.6 19 10.4 21.2 10.2C23.4 10 23.8 8 22.2 7.2", "W", 1.3),
  P(seg(...jp(-3.5), ...jp(3.5), 3.8), "Cr", FRONT), L(LN(...jp(1.4), 3, JA) + LN(...jp(-1.4), 3, JA), "Tk", FRONT),
  star(41.2, 8.6, 1.6, "R"), star(18.6, 27.4, 1.5, "B"),
];
const pf = (t) => [30 - 6 * t + 4 * Math.sin(Math.PI * t), 42 - 24 * t];
// The pipe's swirls: f offset across the stem by off(t).
const swirl = (off, a, b) => curve((t) => { const [x, y] = pf(t), dx = -6 + 4 * Math.PI * Math.cos(Math.PI * t), dy = -24, l = Math.hypot(dx, dy), o = off(t); return [x - dy / l * o, y + dx / l * o]; }, a, b, 24);
// The pipe's stem as one outline, wide at the heads and narrow at the mouthpieces in the middle.
const pipeStem = () => { const l = [], r = [];
  for (let i = 0; i <= 40; i++) { const t = -1 + i / 20, [x, y] = pf(t), dx = -6 + 4 * Math.PI * Math.cos(Math.PI * t), dy = -24, n = Math.hypot(dx, dy), w = 1.4 + 1.5 * t * t;
    l.push(`${r2(x - dy / n * w)} ${r2(y + dx / n * w)}`); r.push(`${r2(x + dy / n * w)} ${r2(y - dx / n * w)}`); }
  return `M${[...l, ...r.reverse()].join("L")}Z`; };
const PIPE = [
  // A glass spoon pipe packed with a bud, a lighter beside it; its stem winds through the middle into the other pipe.
  P(pipeStem(), "B", BACK),
  L(swirl((t) => 1.1 * Math.sin(5 * Math.PI * t), .06, .9), "Lb", { w: .9 }), L(swirl((t) => -1.1 * Math.sin(5 * Math.PI * t + 1), .06, .9), "V", { w: .9 }),
  E(23.8, 15.8, 7, 5.4, "B", { tf: "rotate(-14 23.8 15.8)" }),
  L("M18.4 17.4C19.8 13.6 24.2 12 28.2 13.6", "Lb", { w: .9 }), L("M19.8 20.2C22.2 18.4 26.4 18.6 29.2 16.8", "V", { w: .9 }),
  E(24.8, 11.2, 3, 1.2, "K", { tf: "rotate(-14 24.8 11.2)" }), ...bud(24.8, 9.4),
  C(18, 17.6, .8, "K"),
  ...ol("M26.4 7C25 6 25.8 4.6 27.2 4.4C28.4 4.2 28.8 3.2 28.2 2.6", "W", 1.2),
  P(rr(38.8, 24.6, 4.8, 10, 14), "R"), P(rr(40.3, 18.6, 4, 2.4, 14), "Sd"), L(LN(38.8, 24.6, 6, 104), "W", { w: .9 }),
  star(41, 9.6, 1.6, "R"), star(18.8, 28.4, 1.5, "B"),
];
const EDIBLE = [
  // A crowned gummy bear with a leaf on its belly, standing on a cookie in the middle.
  C(30, 42, 7.6, "T", BACK),
  ...twin(dot, [[27, 39.4, .95], [33.4, 39, .8], [30.6, 37.2, .7], [35.6, 41.6, .7]], "Tk", { at: "back", bare: true }),
  C(26.2, 11.8, 1.9, "R"), C(33.8, 11.8, 1.9, "R"),
  E(26.8, 33.6, 2.5, 2.9, "R"), E(33.2, 33.6, 2.5, 2.9, "R"),
  E(23.8, 23.2, 1.9, 3.2, "R", { tf: "rotate(-35 23.8 23.2)" }), E(36.2, 23.2, 1.9, 3.2, "R", { tf: "rotate(35 36.2 23.2)" }),
  E(30, 26.4, 6, 7.2, "R"), E(27.4, 23, 1, 2, "Rl", { bare: true, tf: "rotate(18 27.4 23)" }),
  ...potLeaf(30, 31, 6, -90, { bare: true }),
  C(30, 15.4, 4.9, "R"), E(30, 17.2, 2, 1.4, "Rl"),
  E(30, 16.4, .7, .5, "K", { bare: true }), C(28.2, 14.4, .65, "K", { bare: true }), C(31.8, 14.4, .65, "K", { bare: true }), L("M29.1 18Q30 18.6 30.9 18", "K"),
  P("M26.4 11.2L26 6.4L28.2 8.4L30 5.4L31.8 8.4L34 6.4L33.6 11.2Z", "Y"), C(30, 9.4, .8, "B", { bare: true }),
  star(19, 10, 1.6, "R"), star(41, 10, 1.6, "B"),
];
const VAPE = [
  // A desktop vaporizer: its cone base is the middle, the filled bag rising off the top of each end.
  P("M26 27.6H34L41 38.6V45.4L34 56.4H26L19 45.4V38.6Z", "S", BACK), L("M19 38.6H41M19 45.4H41", "K", { at: "back", w: SW }),
  P("M24.6 40.2H35.4V43.8H24.6Z", "K", BACK), P("M26 41.1H29.4V42.9H26Z", "R", { at: "back", bare: true }), P("M30.6 41.1H34V42.9H30.6Z", "R", { at: "back", bare: true }),
  L("M22.2 37.4L26.6 29.4M37.8 46.6L33.4 54.6", "W", { at: "back", w: .9 }),
  P("M30 21.2C25.4 20 23.4 16.6 23.4 12.6V9.6C23.4 6.6 26.4 4.4 30 4.4C33.6 4.4 36.6 6.6 36.6 9.6V12.6C36.6 16.6 34.6 20 30 21.2Z", "Bg"),
  L("M26.4 16C27.2 13.4 26 11.4 27.2 8.6M30.6 18C31.8 15.6 30.4 12.8 31.8 10M33.4 14.6C34.2 12.6 33.4 10.4 34.2 8.4", "Lb", { w: .9 }),
  P("M28.4 19.4H31.6V21.2H28.4Z", "R"),
  P("M27.6 21.2H32.4V24.6H27.6Z", "W"), P("M27.6 22.8H32.4V24.6H27.6Z", "G", { bare: true }),
  P("M26.8 24.6H33.2V27.6H26.8Z", "Sd"),
  star(19, 9, 1.6, "R"), star(41, 9, 1.6, "B"), star(19.4, 27, 1.4, "B"), star(40.6, 27, 1.4, "R"),
];
const BONG = [
  // A bong: its round water chamber is the middle, the tube rising off each side, a bud in the bowl; when the 2 lands,
  // steam rises out of the mouthpiece and gathers into the cloud.
  C(30, 42, 10, "Wt", BACK),
  ...twin(dot, [[26, 39.6, 1], [33, 37.8, .9], [28.2, 36, .8], [35.4, 41, .8]], "W", BACK),
  L("M23 36.6Q24.8 33.8 27.8 33.2M37 47.4Q35.2 50.2 32.2 50.8", "W", { at: "back", w: 1 }),
  ...ol("M23.8 36.4L19.6 29.2", "W", 2.2),
  P("M15.8 25.2L23.2 27.4L20.8 31.2L17.2 30Z", "W"), ...bud(19.4, 24.2, 1.15),
  P("M26 9H34V32.84A10 10 0 0 0 26 32.84Z", "W"), P("M24.6 6.8H35.4L34 9.2H26Z", "W"),
  L("M26 16.6L27.2 17.4M34 16.6L32.8 17.4", "K"), L("M27.6 11V30", "Lb", { w: .9 }),
  grp("fx2 fx2-full", [
    grp("wisp", ol("M29 8.4C27.4 6.8 30.6 5.6 29.2 3.8", "W", 1), { st: "--d:0ms" }),
    grp("wisp", ol("M32 8.6C30.8 7 33.4 6 32.2 4.4", "W", .9), { st: "--d:300ms" }),
    grp("wisp", ol("M27.2 8.6C26 7.2 28.4 6.2 27.4 4.8", "W", .9), { st: "--d:550ms" }),
    grp("steam", [
      P("M24.6 6.6C22.2 6.6 21.6 4.2 23.4 3.4C23.6 1.4 26.4.8 27.6 2.4C28.6.6 31.8.8 32.4 2.8C34.4 2.4 36.2 4.4 35 6C35.2 7.2 34 7.6 33.4 7.2H26.4C25.8 7.2 25.2 7 24.6 6.6Z", "W"),
      L("M24.6 4.8C25.4 4 26.6 3.8 27.4 4.4M31.4 3.8C32.4 3.2 33.6 3.4 34.2 4.2", "Lb"),
    ]),
  ]),
  star(40.6, 14, 1.6, "R"), star(39.6, 28.6, 1.5, "B"),
];

// ---- ♦ Narcotics ----
const COKE = [
  // Lines on a round mirror in the middle; a rolled bill and a razor blade above.
  C(30, 42, 10.2, "Sd", BACK), C(30, 42, 8.8, "Lb", BACK),
  L("M23.6 39.4Q24.6 36 28 34.6M36.4 44.6Q35.4 48 32 49.4", "W", { at: "back", w: 1 }),
  ...ol(LN(30, 42, 8.6, -12) + LN(29.29, 38.67, 7.6, -12) + LN(30.71, 45.33, 7.6, -12), "W", 1.3, FRONT),
  ...ol("M20.4 13.6L26.4 35", "G", 3.6),
  L("M20.46 19.36L23.34 18.55M21.96 24.71L24.84 23.9M23.46 30.06L26.34 29.25", "Gd"),
  E(20.4, 13.6, 1.7, .7, "K", { bare: true, tf: "rotate(-15.7 20.4 13.6)" }),
  P(rr(38.2, 22.6, 9, 4.6, -28), "S"), L(LN(38.2, 22.6, 5, -28), "K", { w: 1.1 }),
  star(18.6, 8.4, 1.6, "R"), star(41.4, 9.6, 1.6, "B"),
];
const HEROIN = [
  // A flame in the middle heats both spoons; a syringe dips into each.
  P("M30.8 33C34.2 36.8 33.4 41 32.4 43.6C31.4 46.6 31.4 48.8 29.2 51C25.8 47.2 26.6 43 27.6 40.4C28.6 37.4 28.6 35.2 30.8 33Z", "O", BACK),
  P("M30.44 37.05C32.31 39.14 31.87 41.45 31.32 42.88C30.77 44.53 30.77 45.74 29.56 46.95C27.69 44.86 28.13 42.55 28.68 41.12C29.23 39.47 29.23 38.26 30.44 37.05Z", "Y", { at: "back", bare: true }),
  L("M17.9 7.4L19.6 10.4", "K", { w: 1.1 }), L("M16.42 8.24L19.38 6.56M17.17 11.78L22.03 9.02", "K", { w: 1.2 }),
  P(seg(19.6, 10.4, 26.2, 22, 3.6), "W"), P(seg(22.24, 15.04, 26.2, 22, 2.2), "Tl", { bare: true }),
  P(seg(26.2, 22, 26.9, 23.2, 1.6), "Sd"), L("M26.9 23.2L29.47 27.72", "K"),
  ...ol("M35 29C38.6 26.4 40.2 20.4 41.2 13.4", "S", 1.8), E(41.3, 12.2, 1.7, 2.3, "S", { tf: "rotate(8 41.3 12.2)" }),
  P("M21.8 29.4C22.4 33.8 26 35.2 28.7 35.2C31.4 35.2 35 33.8 35.6 29.4Z", "S"),
  E(28.7, 29.4, 6.9, 1.6, "Sd"), E(28.7, 29.6, 5.2, 1, "Tl", { bare: true }),
  star(41.2, 34, 1.5, "R"), star(18.6, 26, 1.5, "B"),
];
const pill = (x, y, r, deg = 0, o = {}) => [C(x, y, r, "Pb", o), L(LN(x, y, r2(r * 1.3), deg), "Pd", { ...o, w: .8 })];
const FENT = [
  // A baggie of blue pressed pills, a big one in the middle.
  C(30, 42, 7.4, "Pd", FRONT), C(30, 42, 6, "Pb", { at: "front", bare: true }), L("M25 42H35", "Pd", { at: "front", w: 1.1 }),
  L("M25.8 38.6Q27.4 36.6 30 36.2M34.2 45.4Q32.6 47.4 30 47.8", "W", { at: "front", w: .9 }),
  P("M21.4 9.4H38.6V29.2Q38.6 31.4 36.4 31.4H23.6Q21.4 31.4 21.4 29.2Z", "Bg"), P("M21.4 12H38.6V14H21.4Z", "R"),
  L("M23.2 16V29", "W", { w: 1 }),
  ...pill(29.2, 20.6, 2.6, 5), ...pill(35, 21, 2.4, 40), ...pill(25, 20.4, 2.3, -30), ...pill(26, 26.6, 2.6, 20), ...pill(32.6, 27.2, 2.6, -15),
  ...pill(20.4, 35.6, 2.3, 30), ...pill(39.4, 34, 2.2, -20),
  star(18.6, 8, 1.5, "R"), star(41.4, 8, 1.5, "B"),
];
const CHARGER = [P("M-3.3-2.2H2.4C4-2.2 4.4-.8 5.6-.8H6.4V.8H5.6C4.4.8 4 2.2 2.4 2.2H-3.3C-5.6 2.2-5.6-2.2-3.3-2.2Z", "S"), L("M-3.6-1H2", "W", { w: .8 })];
const NITROUS = [
  // A balloon tied off over two whipped-cream chargers in the middle (they point opposite ways, so the pair turns round).
  P("M30 30.8C23.2 30.4 21 23.4 21 18.4C21 12.4 25 7.6 30 7.6C35 7.6 39 12.4 39 18.4C39 23.4 36.8 30.4 30 30.8Z", "R"),
  L("M24.6 15.4C24.8 12.6 26.4 10.8 28.4 10.2", "W", { w: 1.2 }),
  P("M28.6 32.6L30 30.6L31.4 32.6Z", "R"), L("M30 32.6C28.8 34 31.2 35.2 30 37", "K", { w: .8 }),
  ...place(CHARGER, "translate(29 38.8) rotate(180) scale(1.3)", FRONT), ...place(CHARGER, "translate(31 45.2) scale(1.3)", FRONT),
  star(18.6, 9.6, 1.6, "B"), star(41.4, 9.6, 1.6, "Y"), star(19.6, 29.4, 1.4, "Y"), star(40.4, 29.4, 1.4, "B"),
];
const RXB = [ // a pill bottle in its own coordinates: the mouth at the origin, the base 15 down
  P("M-3.8 0H3.8V1.8H-3.8Z", "Am"), P("M-4.8 1.8H4.8V13.8Q4.8 15 3.6 15H-3.6Q-4.8 15-4.8 13.8Z", "Am"),
  P("M-4.8 5H4.8V11.6H-4.8Z", "W"), L("M-3.2 7H2.4M-3.2 9H.8", "K"), L("M-3.6 12.6V14M-3.6 2.6V4.2", "W", { w: .9 }),
];
const capsule = (x, y, deg) => [...ol(LN(x, y, 3.2, deg), "O", 2.6), L(LN(x, y, 2.6, deg + 90), "Tk")];
const ADDY = [
  // An open pill bottle spilling capsules toward a big scored tablet in the middle; when the 2 lands they pour out of it.
  C(30, 42, 7.2, "O", FRONT), L("M23.6 42H36.4", "Tk", { at: "front", w: 1.1 }),
  L("M25.6 38.4Q27.2 36.4 30 36M34.4 45.6Q32.8 47.6 30 48", "W", { at: "front", w: .9 }),
  ...place(RXB, "translate(29.4 26.4) rotate(160) scale(1.25)"),
  P(rr(39.4, 12.6, 6.6, 3.6, 18), "W"), L(LN(...pt(39.4, 12.6, -1.6, 18), 2.6, 108) + LN(39.4, 12.6, 2.6, 108) + LN(...pt(39.4, 12.6, 1.6, 18), 2.6, 108), "Sd"),
  grp("fx2 fx2-full", [[capsule(31.6, 31, 35), 31.6, 31], [capsule(26.2, 32.4, -40), 26.2, 32.4], [capsule(36.2, 32.8, 70), 36.2, 32.8],
    [[C(25.4, 36.2, 1.7, "O")], 25.4, 36.2], [[C(37.6, 29, 1.7, "O")], 37.6, 29]]
    .map(([sh, x, y], i) => grp("spill", sh, { st: `--dx:${r2(29.4 - x)}px;--dy:${r2(26.4 - y)}px;--d:${i * 90}ms` }))),
  star(18.6, 30, 1.5, "R"), star(41.4, 22, 1.5, "B"),
];

// theme → { suits: [{ tint, mid } for ♠ ♣ ♦ ♥], cards: { "<suit>:<rank>": shapes | { k, art: shapes } } }; k shrinks
// a picture about the centre to keep it clear of the card's edges. A card with no shapes yet draws
// the classic face (and the Locker shows it as "Art soon").
// ---- CMS Athletics: maroon and gold, players drawn as sports pictograms, on rings instead of rays ----
// A path through points; a circle as a path (for rings drawn as lines); a stadium (a running track's shape), a straights
// long, r the bends' radius; and a band of a ring from angle a to b.
const path = (...ps) => "M" + ps.map((p) => p.join(" ")).join("L");
const circ = (cx, cy, r) => `M${r2(cx - r)} ${cy}a${r} ${r} 0 1 0 ${r2(2 * r)} 0a${r} ${r} 0 1 0 ${r2(-2 * r)} 0`;
const stadium = (cx, cy, a, r) => `M${r2(cx - a)} ${r2(cy - r)}H${r2(cx + a)}A${r} ${r} 0 0 1 ${r2(cx + a)} ${r2(cy + r)}H${r2(cx - a)}A${r} ${r} 0 0 1 ${r2(cx - a)} ${r2(cy - r)}Z`;
const annSeg = (cx, cy, r0, r1, a, b) => { const [ax, ay] = pt(cx, cy, r1, a), [bx, by] = pt(cx, cy, r1, b), [cx2, cy2] = pt(cx, cy, r0, b), [dx, dy] = pt(cx, cy, r0, a);
  return `M${ax} ${ay}A${r1} ${r1} 0 0 1 ${bx} ${by}L${cx2} ${cy2}A${r0} ${r0} 0 0 0 ${dx} ${dy}Z`; };
// A player: a thick torso and limbs, round-ended, with an ink edge, and a round head; far limbs (behind the body) a
// darker maroon. The body is one colour, like a stadium sign.
const fig = ([hx, hy], torso, limbs, far = [], { k = "Mr", hr = 2.3, w = 2.2 } = {}) => {
  const t = path(...torso), l = limbs.map((ps) => path(...ps)).join(""), f = far.map((ps) => path(...ps)).join("");
  return [...(f ? [L(f, "K", { w: w + 1.5 }), L(f, "Md", { w })] : []),
    L(t, "K", { w: 4.8 }), L(l, "K", { w: w + 1.5 }), L(t, k, { w: 3.3 }), L(l, k, { w }), C(hx, hy, hr, k)];
};
// A baseball: white, its two red seams bowed toward each other, stitched (each tick has its twin turned round the ball).
const baseball = (cx, cy, r, o = {}) => { const a = r2(r * .62), b = r2(r * .78), c = r2(r * .28), s = (n) => r2(n);
  const seam = `M${s(cx - a)} ${s(cy - b)}Q${s(cx - c)} ${cy} ${s(cx - a)} ${s(cy + b)}M${s(cx + a)} ${s(cy - b)}Q${s(cx + c)} ${cy} ${s(cx + a)} ${s(cy + b)}`;
  const ticks = [-.5, 0, .5].flatMap((f) => { const y = s(cy + f * r * .82), x = cx - (r * .41 + Math.abs(f) * r * .16);
    return [`M${s(x - r * .16)} ${s(y - r * .1)}l${s(r * .32)} ${s(r * .2)}`, `M${s(2 * cx - x + r * .16)} ${s(2 * cy - y + r * .1)}l${s(-r * .32)} ${s(-r * .2)}`]; }).join("");
  return [C(cx, cy, r, "W", o), L(seam, "R", { ...o, w: .8 }), L(ticks, "R", { ...o, w: .6 })];
};
// The diagonal's angle, for pieces laid along it.
const DIAG = -9.46;
const along = (t) => [r2(30 + t * Math.cos(DIAG * Math.PI / 180)), r2(42 + t * Math.sin(DIAG * Math.PI / 180))];
const dots = (d, k = "Mr") => L(d, k, { w: 1.1, dash: "0 2.3" });
const speed = (d) => L(d, "Mr", { w: .9 });

// ♦ Track & Field
const HURDLER = [
  // A hurdler clearing the hurdle, whose striped board is the diagonal.
  speed("M14.6 24.4H18.6M14 28.4H17.4M15.2 32.4H18.6"),
  ...fig([34.6, 18.6], [[32.2, 22.4], [27.4, 30.2]],
    [[[27.4, 30.2], [33.4, 32.6], [39.4, 32.8]], [[32.2, 22.4], [36.4, 25], [40.4, 26.2]]],
    [[[27.4, 30.2], [22.6, 29.4], [20.6, 34]], [[32.2, 22.4], [28, 25.4], [24.4, 23.4]]]),
  P(rr(30, 42, 25, 3.2, DIAG), "W", FRONT), ...[-9.6, 0, 9.6].map((t) => P(rr(...along(t), 4.8, 2.4, DIAG), "Mr", { at: "front", bare: true })),
  star(41.6, 12, 1.7, "Y"), star(20, 12.6, 1.4, "Mr"),
];
const RELAY = [
  // A runner, baton in the back hand, over a running track laid along the diagonal (four laps of the relay).
  speed("M14.4 13.8H18.6M13.8 17.8H17.2M15 21.8H18.4"),
  ...fig([34, 9.8], [[32.6, 13.6], [29.6, 21.8]],
    [[[29.6, 21.8], [35, 23.2], [34.4, 29]], [[32.6, 13.6], [36.6, 16.2], [37.8, 12.6]]],
    [[[29.6, 21.8], [27.2, 27.2], [22.2, 28]], [[32.6, 13.6], [28.4, 16.6], [25.6, 20]]]),
  P(rr(25.2, 21.2, 1.9, 6.4, 34), "Y"), L(LN(25.2, 21.2, 1.4, -56), "Mr", { w: .8 }),
  P(stadium(30, 42, 6.4, 6.6), "Mr", { at: "front", tf: `rotate(${DIAG} 30 42)` }),
  L(stadium(30, 42, 6.4, 4.9), "W", { at: "front", tf: `rotate(${DIAG} 30 42)` }),
  P(stadium(30, 42, 6.4, 3.3), "G", { at: "front", tf: `rotate(${DIAG} 30 42)` }),
  star(41.4, 27, 1.6, "Y"), star(40.4, 6.4, 1.3, "Mr"),
];
const SHOTPUT = [
  // A thrower in the circle, the shot tucked at the neck; the circle's stop board, and the sector lines fanning out.
  L(path(pt(30, 42, 9.4, -107.5), pt(30, 42, 31, -107.5)) + path(pt(30, 42, 9.4, -72.5), pt(30, 42, 31, -72.5)), "W", { w: 1 }),
  ...ol(`M${pt(30, 42, 7.9, -126).join(" ")}A7.9 7.9 0 0 1 ${pt(30, 42, 7.9, -54).join(" ")}`, "W", 1.6),
  ...fig([29.2, 10], [[29.8, 13.8], [28.4, 21.8]],
    [[[28.4, 21.8], [32.8, 25.4], [35.4, 29.4]], [[29.8, 13.8], [25.6, 12.2], [21.6, 10.4]]],
    [[[28.4, 21.8], [24.2, 25.2], [23.4, 29.8]], [[29.8, 13.8], [33.6, 15.4], [32, 12.2]]]),
  C(32.6, 10.8, 2.4, "Sd"), C(31.8, 10, .7, "S", { bare: true }),
  C(30, 42, 6.8, "S", BACK), L(circ(30, 42, 5.6), "W", { at: "back", w: 1 }),
  star(41.2, 10, 1.7, "Y"), star(18.8, 24, 1.4, "Mr"),
];
const LONGJUMP = [
  // A long jumper in the sail, legs out for the sand, over a raked pit along the diagonal.
  dots("M15.4 31.6Q16.6 20 23.6 14.2"),
  ...fig([26.8, 12.4], [[28.2, 16], [30.6, 24]],
    [[[30.6, 24], [35.6, 25.2], [41, 23.6]], [[28.2, 16], [32.6, 18], [37.2, 18.2]]],
    [[[30.6, 24], [35.2, 27.2], [40.6, 27.4]], [[28.2, 16], [32, 15.6], [36.6, 14.4]]]),
  P(rr(30, 42, 27, 9.4, DIAG), "Tl", FRONT),
  L([-2.4, 0, 2.4].map((n) => path(...[-11.3, 11.3].map((t) => { const [x, y] = along(t); return [r2(x - n * Math.sin(DIAG * Math.PI / 180)), r2(y + n * Math.cos(DIAG * Math.PI / 180))]; }))).join(""), "T", { at: "front", w: .7, dash: "2.6 1.4" }),
  ...twin(dot, [[44, 36.6, .9], [45.6, 39.4, .7], [42.4, 34.6, .6]], "Tl", FRONT),
  star(42, 9.6, 1.8, "Y"), star(18.4, 8.6, 1.4, "Mr"),
];
const JAV = [[-26, 1.6], [-24, 1.9], [-2.6, 2.3], [2.6, 2.3], [24, 1.9], [26, 1.6]];
const JAVELIN = [
  // A thrower's follow-through after letting go; the javelin (it flies in when the 2 lands) crosses the middle.
  ...fig([24.6, 11], [[24.2, 14.8], [22.4, 23]],
    [[[22.4, 23], [25.6, 27.2], [27.6, 31.8]], [[24.2, 14.8], [28.4, 12.6], [32.2, 10.2]]],
    [[[22.4, 23], [19.4, 27.2], [16.4, 30.6]], [[24.2, 14.8], [20.6, 17.4], [17.6, 19.6]]]),
  speed("M34.6 8.4L37.4 6.6M35.4 11.8L38.6 10.8"),
  grp("fx2 fx2-full", [grp("fly", [
    P(`M${pt(30, 42, 30, -60).join(" ")}L${JAV.map(([t, w]) => pt(...pt(30, 42, t, -60), w / 2, 30).join(" ")).join("L")}L${pt(30, 42, -30, -60).join(" ")}L${JAV.slice().reverse().map(([t, w]) => pt(...pt(30, 42, t, -60), w / 2, 210).join(" ")).join("L")}Z`, "W"),
    P(seg(...pt(30, 42, -2.6, -60), ...pt(30, 42, 2.6, -60), 3), "Mr"),
    L(path(pt(30, 42, 26, -60), pt(30, 42, 29.4, -60)) + path(pt(30, 42, -26, -60), pt(30, 42, -29.4, -60)), "S", { w: 1 }),
  ], { st: `--dx:${r2(22 * Math.cos(-Math.PI / 3))}px;--dy:${r2(22 * Math.sin(-Math.PI / 3))}px` })], FRONT),
  star(41, 28.4, 1.6, "Y"), star(37.2, 19.6, 1.3, "Mr"),
];

// ♣ Baseball
const CATCHER = [
  // The catcher in the crouch, masked, mitt up; the strike zone with the pitch in it.
  ...fig([31.2, 13.8], [[29.8, 17.6], [25.4, 24.2]],
    [[[25.4, 24.2], [31.2, 25.6], [29.2, 31.6]], [[29.8, 17.6], [33.4, 20.4], [36, 19]]],
    [[[25.4, 24.2], [29.6, 27.8], [26.6, 32.2]], [[29.8, 17.6], [27, 21.6], [29.4, 24.2]]]),
  L("M31 12.2H34M31 14H34.2M31.4 15.8H33.4M32.6 11.6V16.4", "K", { w: .7 }),
  E(37.8, 18.2, 2.8, 2.5, "Br"), E(38, 18.2, 1.5, 1.3, "T", { bare: true }),
  L("M23.8 35.6H36.2V48.4H23.8Z", "W", { at: "front", w: .9, dash: "1.6 1.2" }), ...baseball(30, 42, 4, FRONT),
  star(41.6, 10.4, 1.7, "Y"), star(19.6, 14.6, 1.4, "Mr"),
];
const PITCHER = [
  // The pitcher's leg kick on top of the mound; the rubber across the mound in the middle.
  ...fig([27.4, 11.8], [[28.2, 15.6], [29.4, 24.2]],
    [[[29.4, 24.2], [29.8, 29.8], [29.4, 35.2]], [[28.2, 15.6], [32.4, 17.2], [35.2, 16.2]]],
    [[[29.4, 24.2], [34.2, 21.8], [33, 27.4]], [[28.2, 15.6], [24.2, 17.4], [22.4, 13.6]]]),
  E(36.2, 16, 2.4, 2, "Br"), ...baseball(22, 12.4, 1.7),
  E(30, 42, 11.6, 6.4, "T", BACK), E(30, 42, 7, 3.4, "Tl", { at: "back", bare: true }),
  P(rr(30, 42, 7, 1.8, DIAG), "W", FRONT),
  star(41.8, 26.4, 1.7, "Y"), star(19, 26, 1.4, "Mr"),
];
const SLUGGER = [
  // The slugger at contact, the bat coming through; the ball in the middle with the crack of the hit.
  ...fig([24.4, 11.4], [[25, 15.2], [23.4, 23.6]],
    [[[23.4, 23.6], [27.4, 27.2], [29.4, 32.2]], [[25, 15.2], [28.2, 18.6], [30.6, 21.2]]],
    [[[23.4, 23.6], [20.4, 27.8], [18.4, 32.6]], [[25, 15.2], [27.4, 19.4], [30.4, 21.8]]]),
  P("M22 11.2A2.6 2.6 0 0 1 27 10.4L28.8 11H26.8Z", "N"),
  P(seg(30.4, 21.4, 35.8, 35.4, 1.6, 3.6), "Tl"), C(30.1, 20.7, 1.2, "Tl"),
  P(starN(30, 42, 9, 5, 8, -90 + DIAG), "Y", FRONT), ...baseball(30, 42, 4, FRONT),
  star(41.4, 10.4, 1.7, "Y"), star(18.8, 26.4, 1.4, "Mr"),
];
const GRANDSLAM = [
  // The infield diamond, bases loaded; the ball flies out over the fence, which rings the field.
  ...ol(`M${pt(30, 42, 20.4, -146).join(" ")}A20.4 20.4 0 0 1 ${pt(30, 42, 20.4, -34).join(" ")}`, "G", 2.4),
  L(`M${pt(30, 42, 20.4, -146).join(" ")}A20.4 20.4 0 0 1 ${pt(30, 42, 20.4, -34).join(" ")}`, "W", { w: .7 }),
  dots("M30 30.6Q31 18 37.4 13.6"), ...baseball(39.2, 11.6, 2.8),
  P("M30 30L42 42L30 54L18 42Z", "T", FRONT), P("M30 33.8L38.2 42L30 50.2L21.8 42Z", "G", FRONT),
  ...[[30, 31.6], [40.4, 42], [30, 52.4], [19.6, 42]].map(([x, y]) => P(rr(x, y, 2.6, 2.6, 45), "W", FRONT)), C(30, 42, 1.8, "Tl", FRONT),
  star(19.6, 11.6, 2, "Y"), star(25.4, 16.4, 1.3, "Mr"),
];
const HOMERUN = [
  // The bat through the zone and the ball rocketing off it (it launches when the 2 lands); the crack in the middle.
  P(seg(15.2, 27.8, 33.6, 34.6, 1.6, 3.8), "Tl"), C(14.8, 27.6, 1.3, "Tl"),
  speed("M36.6 20.2L33.4 25.2M39.6 21L37.2 25M33.4 18.4L30.2 22.4"),
  grp("fx2 fx2-full", [grp("spill", baseball(39.6, 14.2, 3.6), { st: "--dx:-9.6px;--dy:27.8px;--d:0ms" })]),
  grp("fx2 fx2-full", [grp("pop", [P(starN(30, 42, 9.6, 5.2, 12, -90 + DIAG), "W"), P(starN(30, 42, 6.2, 3.4, 12, -75 + DIAG), "Y", { bare: true })])], FRONT),
  star(19, 12, 2, "Y"), star(42, 28.4, 1.5, "Mr"), star(24.6, 18.6, 1.3, "Y"),
];

// ♠ Swim & Dive
const WAVE = (y, x0 = 14.6, x1 = 45.4) => { let d = `M${x0} ${y}`; for (let x = x0; x < x1 - .1; x += 4) d += `Q${r2(x + 1)} ${r2(y - 1.3)} ${r2(x + 2)} ${y}T${r2(x + 4)} ${y}`; return d; };
const FREESTYLE = [
  // A freestyler mid-stroke in a gold cap, breathing to the side; the lane rope runs along the diagonal.
  ...fig([37, 26], [[33.6, 27.8], [25.2, 29.4]],
    [[[25.2, 29.4], [21, 28.6], [16.8, 27.4]], [[33.6, 27.8], [31.2, 22.2], [36, 20.6]]],
    [[[25.2, 29.4], [20.8, 30.8], [16.6, 31.6]], [[33.6, 27.8], [38, 30], [41.8, 29.4]]]),
  P("M34.7 25.6A2.3 2.3 0 0 1 39.3 25.6Z", "Y"), L("M36.2 26.2H38.6", "K", { w: .9 }),
  L(WAVE(31.6, 22.6, 46), "Pd", { w: 1 }), L(WAVE(35, 14.6, 34.6), "Pb", { w: 1 }),
  ...twin(dot, [[15.6, 25.4, .8], [14.4, 30.6, .7]], "W"),
  L(path(along(-14), along(14)), "K", { at: "front", w: .9 }),
  ...[-12, -8, -4, 0, 4, 8, 12].map((t, i) => E(...along(t), 1.7, 2.1, [3, 0, 3].includes(i) ? "Mr" : i % 2 ? "Y" : "W", { at: "front", tf: `rotate(${DIAG} ${along(t).join(" ")})` })),
  star(18.6, 13.4, 1.7, "Y"), star(42, 13, 1.4, "Mr"),
];
const BUTTERFLY = [
  // A butterflyer's arms sweeping over the water; in the middle, a butterfly (the stroke's namesake).
  ...fig([32.2, 17.8], [[30.6, 21.4], [24.8, 27.8]],
    [[[24.8, 27.8], [20, 27], [16.4, 23.6]], [[30.6, 21.4], [35.6, 18.2], [40.8, 20.4]]],
    [[[24.8, 27.8], [20.4, 28.8], [16.6, 25.8]], [[30.6, 21.4], [35.4, 23.4], [40.6, 26.2]]]),
  L(WAVE(30.4, 18, 46), "Pd", { w: 1 }), ...twin(dot, [[42.6, 23.4, .8], [15.4, 21.4, .7]], "W"),
  ...[[-130, "Mr"], [-50, "Mr"], [50, "Mr"], [130, "Mr"]].flatMap(([a, k]) => { const [x, y] = pt(30, 42, 5.2, a);
    return [E(x, y, 5, 3.4, k, { at: "front", tf: `rotate(${a} ${x} ${y})` }), E(...pt(30, 42, 6.4, a), 1.5, 1.1, "Y", { at: "front", tf: `rotate(${a} ${pt(30, 42, 6.4, a).join(" ")})` })]; }),
  E(30, 42, 1.3, 6.2, "K", FRONT),
  star(18.6, 10.6, 1.7, "Y"), star(41.8, 12, 1.4, "Mr"),
];
const LIFEGUARD = [
  // The lifeguard on watch, whistle on, rescue tube in hand; a life ring in the middle.
  ...fig([30, 11.2], [[30, 15.2], [30, 23.4]],
    [[[30, 23.4], [32.4, 28.4], [33.4, 33.4]], [[30, 15.6], [34.4, 13.4], [36.8, 9.2]]],
    [[[30, 23.4], [27.6, 28.4], [26.6, 33.4]], [[30, 15.6], [25.8, 18.4], [24.6, 22.6]]], { hr: 2.5 }),
  L("M28.2 15.2Q30 19.4 31.8 15.2", "Y", { w: .7 }), P(rr(30.4, 18.6, 2.4, 1.3, 0), "Y"),
  P(rr(22.4, 25.4, 3.4, 10.4, 8), "R"), L(LN(22.4, 25.4, 2.4, 98) + LN(22.4, 25.4, 2.4, 8), "W", { w: 1 }),
  C(30, 42, 9, "W", FRONT), ...[-112.5, -22.5, 67.5, 157.5].map((a) => P(annSeg(30, 42, 4.8, 9, a, a + 45), "R", { at: "front", bare: true })),
  L(circ(30, 42, 9), "K", { at: "front", w: SW }), C(30, 42, 4.8, "Wt", FRONT),
  star(41.6, 22.6, 1.7, "Y"), star(19.4, 10.4, 1.4, "Mr"),
];
const ANCHOR = [
  // An anchor (the relay's last leg), roped in gold, over a gold medal.
  ...ol(circ(30, 8.6, 2.1), "Mr", 1.3), ...ol("M30 10.8V31.6", "Mr", 2.3), ...ol("M24.6 14.6H35.4", "Mr", 2),
  C(24.2, 14.6, 1.2, "Mr"), C(35.8, 14.6, 1.2, "Mr"),
  ...ol("M21.8 25.2Q22.6 32.8 30 32.8Q37.4 32.8 38.2 25.2", "Mr", 2.3),
  P("M19.4 27.4L21.6 22.2L24 26.6Z", "Mr"), P("M40.6 27.4L38.4 22.2L36 26.6Z", "Mr"),
  ...ol("M30 17.2C34.4 19.4 25.6 21.6 30 24.2C34.2 26.6 26 28.2 30 30.6", "Y", .9),
  C(30, 42, 7.6, "Y", FRONT), L(circ(30, 42, 5.8), "Am", { at: "front", w: .8 }), P(starN(30, 42, 4, 1.8, 8, -90 + DIAG), "Mr", FRONT),
  star(18.6, 9.6, 1.8, "Y"), star(41.4, 9.6, 1.8, "Y"),
];
const HIGHDIVE = [
  // A diver off the platform, head first toward the middle; the splash crowns up when the 2 lands.
  P("M13.4 11.2H24V13H13.4Z", "W"), P("M13.4 13H17V19.4H13.4Z", "Sd"),
  dots("M23.4 9.2Q27.4 5.4 29.4 8.6", "Mr"),
  ...place(fig([29.8, 26], [[30, 22.6], [30.6, 14.6]],
    [[[30.6, 14.6], [31.2, 10], [31.8, 5.8]], [[30, 22.6], [34.6, 21.6], [38.6, 18.6]]],
    [[[30.6, 14.6], [30, 10], [29.6, 6]], [[30, 22.6], [25.4, 21.4], [21.4, 18.4]]]), "rotate(12 30 32)"),
  E(30, 42, 16, 5.2, "Wt", BACK), L("M17.6 42.6Q30 47.8 42.4 41.4", "Pb", { at: "back", w: .9 }),
  grp("fx2 fx2-full", [grp("pop", [P(starN(30, 42, 9.4, 5, 10, -90 + DIAG), "W"), C(30, 42, 4.6, "Pb"), ...twin(dot, [[38.8, 33.6, 1], [21.8, 35.4, .8], [35.4, 31.2, .7]], "W")])], FRONT),
  star(41.6, 9.6, 1.8, "Y"), star(40, 20.4, 1.3, "Mr"),
];

// ♥ Intramurals
const DODGEBALL = [
  // A player bending back under a ball whizzing past; a dodgeball in the middle.
  ...fig([19.6, 19], [[22.6, 20.8], [30.4, 25.4]],
    [[[30.4, 25.4], [34.4, 28.4], [32.6, 33.6]], [[22.6, 20.8], [21.6, 15.6], [24.2, 11.6]]],
    [[[30.4, 25.4], [30.6, 29], [27.6, 33.8]], [[22.6, 20.8], [19.6, 24.6], [16, 25.6]]]),
  speed("M38.4 12.6H43.4M38.8 15.6H42.6M37.6 18.4H41.4"), C(34, 15.4, 3, "R"), L("M32.6 13.6Q33.4 12.8 34.6 12.8", "W", { w: .9 }),
  C(30, 42, 7, "R", FRONT), ...twin((x, y) => L(`M${x} ${y}Q${r2(x + 1.4)} ${r2(y - 1.6)} ${r2(x + 3.4)} ${r2(y - 1.4)}`, "W", { at: "front", w: 1.1 }), [[25.6, 40.6]]),
  ...twin(dot, [[33.4, 39.6, .5], [27.6, 44.6, .5], [34, 44.8, .5]], "Rl", { at: "front", bare: true }),
  star(41.6, 27.4, 1.7, "Y"), star(40.6, 6.6, 1.3, "Mr"),
];
const CORNHOLE = [
  // A cornhole board with a bag sailing at the hole; a bean bag in the middle.
  P("M22.6 16.8H37.4L41.4 33.2H18.6Z", "Mr"), L("M23.4 18H36.6M20 31.8H40", "Y", { w: .9 }),
  E(30, 21.2, 2.8, 1.3, "K"),
  dots("M26.4 33.8Q22.4 18 31.8 10.8"), P(rr(35.2, 9.4, 4.4, 3.8, 18), "Y"), L(rr(35.2, 9.4, 3, 2.4, 18), "Tk", { w: .6, dash: ".7 .6" }),
  P(rr(30, 42, 9, 9, 45 + DIAG), "Y", FRONT), L(rr(30, 42, 7, 7, 45 + DIAG), "Tk", { at: "front", w: .7, dash: "1 .8" }),
  star(18.4, 13.4, 1.7, "Y"), star(42, 14.4, 1.4, "Mr"),
];
const TRIVIA = [
  // Trivia night: a big question, a pencil for the answer sheet; the buzzer in the middle.
  ...ol("M24.8 15.4C24.8 10.2 35.2 10 35.2 15.4C35.2 19.4 30 19.6 30 24.2V25.6", "Y", 2.8), C(30, 30.2, 1.9, "Y"),
  P(seg(16.4, 30.8, 20.6, 19.6, 2.6), "Y"), P(`M${pt(16.4, 30.8, 1.3, 159.4).join(" ")}L${pt(16.4, 30.8, 1.3, -20.6).join(" ")}L${pt(16.4, 30.8, 3.2, 110).join(" ")}Z`, "Cr"),
  P(seg(20.6, 19.6, 21.2, 18, 2.6), "Rl"),
  C(30, 42, 7.8, "Sd", FRONT), C(30, 42, 5.6, "R", FRONT), ...twin((x, y) => L(`M${x} ${y}Q${r2(x + 1)} ${r2(y - 1.6)} ${r2(x + 3)} ${r2(y - 1.8)}`, "W", { at: "front", w: 1 }), [[26.2, 41.6]]),
  star(41.6, 22.4, 1.7, "Mr"), star(40.6, 10.6, 1.4, "Y"), star(19.4, 10.4, 1.4, "Y"),
];
const pin = (x, y0, h, deg = 0) => { const p = (dx, dy) => `${r2(x + dx * h)} ${r2(y0 + dy * h)}`, o = { tf: `rotate(${deg} ${x} ${r2(y0 + h)})` };
  return [P(`M${p(0, 0)}C${p(.2, 0)} ${p(.22, .28)} ${p(.1, .36)}C${p(.3, .5)} ${p(.32, .8)} ${p(.17, 1)}L${p(-.17, 1)}C${p(-.32, .8)} ${p(-.3, .5)} ${p(-.1, .36)}C${p(-.22, .28)} ${p(-.2, 0)} ${p(0, 0)}Z`, "W", o),
    L(`M${p(-.115, .31)}L${p(.115, .31)}M${p(-.13, .4)}L${p(.13, .4)}`, "Mr", { ...o, w: .9 })]; };
const BOWLING = [
  // A strike: the pins scattering; a bowling ball in the middle.
  ...pin(23, 13.4, 15.6, -20), ...pin(37, 13.4, 15.6, 20), ...pin(30, 10.6, 18),
  L("M17.4 18.6L15 17.4M42.6 18.6L45 17.4M19.6 12L18 9.8M40.4 12L42 9.8", "Mr", { w: .9 }),
  C(30, 42, 7.4, "N", FRONT), ...twin((x, y) => C(x, y, .95, "K", { at: "front", bare: true }), [[28.3, 39.4]]), C(30, 42, 1.1, "K", { at: "front", bare: true }),
  ...twin((x, y) => L(`M${x} ${y}Q${r2(x + .8)} ${r2(y - 1.4)} ${r2(x + 2.6)} ${r2(y - 1.8)}`, "Lb", { at: "front", w: .9 }), [[24.6, 41]]),
  star(18.2, 26.4, 1.7, "Y"), star(41.8, 26.4, 1.7, "Y"),
];
const INNERTUBE = [
  // A player afloat in an inner tube, arm through the throw; the ball splashes down in the middle when the 2 lands.
  L(WAVE(33.8, 15.4, 44.6), "Pd", { w: 1 }),
  E(30, 28, 11.8, 4.8, "O"), E(30, 27.2, 6.6, 1.9, "Pd", { bare: true }),
  ...fig([28.8, 14.6], [[29.4, 18.4], [30, 27.4]],
    [[[29.4, 18.4], [33.4, 14.8], [35.4, 10.6]], [[29.4, 18.4], [25.4, 20.4], [21.8, 19]]]),
  P("M26.5 14.4A2.3 2.3 0 0 1 31.1 14.4Z", "W"), C(27.8, 15.2, .7, "W"),
  P("M18.2 28A11.8 4.8 0 0 0 41.8 28L36.6 27.2A6.6 1.9 0 0 1 23.4 27.2Z", "O"),
  L("M20.4 29.6Q22.6 31.6 26.4 32.2", "W", { w: .9 }), dots("M36.4 9.6Q43.4 17 34.8 35.2"),
  E(30, 42, 16, 5.4, "Wt", BACK),
  grp("fx2 fx2-full", [grp("pop", [P(starN(30, 42, 10.4, 6.6, 12, -90 + DIAG), "W"), C(30, 42, 5.8, "Y"),
    L("M24.6 40.6Q30 43.6 35.4 40.6M24.6 43.4Q30 40.4 35.4 43.4M30 36.2V47.8", "B", { w: .8 })])], FRONT),
  star(41.4, 9.4, 1.8, "Y"), star(18.6, 9.4, 1.4, "Mr"),
];

const FULL = {
  substances: {
    suits: [{ tint: "#e6cd98", mid: "#d4b679" }, { tint: "#c9dcb4", mid: "#abc692" }, { tint: "#ccd7e6", mid: "#abbdd5" }, { tint: "#ddcbea", mid: "#c4acd9" }],
    cards: {
      "0:J": { k: .94, art: NATTY }, "0:Q": { k: .94, art: BUSCH }, "0:K": { k: .94, art: COORS }, "0:A": { k: .92, art: SAPPORO }, "0:2": { k: .9, art: COW },
      "1:J": { k: .94, art: JOINT }, "1:Q": { k: .92, art: PIPE }, "1:K": { k: .94, art: EDIBLE }, "1:A": { k: .92, art: VAPE }, "1:2": { k: .9, art: BONG },
      "2:J": { k: .94, art: COKE }, "2:Q": { k: .94, art: HEROIN }, "2:K": { k: .94, art: FENT }, "2:A": { k: .92, art: NITROUS }, "2:2": { k: .9, art: ADDY },
      "3:J": SHROOMS, "3:Q": { k: .94, art: ACID }, "3:K": { k: .92, art: SALVIA }, "3:A": { k: .92, art: AYAHUASCA }, "3:2": { k: .9, art: DMT } },
  },
  cms: {
    bg: "rings",
    suits: [{ tint: "#d3e5ef", mid: "#b6d4e5" }, { tint: "#d8e4c6", mid: "#bfd3a6" }, { tint: "#edd6c6", mid: "#e0bca6" }, { tint: "#ecd5d8", mid: "#dcb8bd" }],
    cards: {
      "0:J": { k: .94, art: FREESTYLE }, "0:Q": { k: .94, art: BUTTERFLY }, "0:K": { k: .92, art: LIFEGUARD }, "0:A": { k: .92, art: ANCHOR }, "0:2": { k: .9, art: HIGHDIVE },
      "1:J": { k: .94, art: CATCHER }, "1:Q": { k: .94, art: PITCHER }, "1:K": { k: .94, art: SLUGGER }, "1:A": { k: .92, art: GRANDSLAM }, "1:2": { k: .9, art: HOMERUN },
      "2:J": { k: .94, art: HURDLER }, "2:Q": { k: .94, art: RELAY }, "2:K": { k: .94, art: SHOTPUT }, "2:A": { k: .92, art: LONGJUMP }, "2:2": { k: .9, art: JAVELIN },
      "3:J": { k: .94, art: DODGEBALL }, "3:Q": { k: .94, art: CORNHOLE }, "3:K": { k: .94, art: TRIVIA }, "3:A": { k: .92, art: BOWLING }, "3:2": { k: .9, art: INNERTUBE } },
  },
};
export const isFullArt = (theme) => Object.hasOwn(FULL, theme);

function shape(sh) {
  if (sh.t === "g") return `<g class="${sh.cls}"${sh.st ? ` style="${sh.st}"` : ""}>${sh.items.map(shape).join("")}</g>`;
  const col = COL[sh.k], tf = sh.tf ? ` transform="${sh.tf}"` : "";
  if (sh.t === "l") return `<path d="${sh.d}" fill="none" stroke="${col}" stroke-width="${sh.w ?? LW}" stroke-linecap="round" stroke-linejoin="round"${sh.dash ? ` stroke-dasharray="${sh.dash}"` : ""}${tf}/>`;
  const geo = sh.t === "p" ? `<path d="${sh.d}"` : sh.t === "c" ? `<circle cx="${sh.cx}" cy="${sh.cy}" r="${sh.r}"` : `<ellipse cx="${sh.cx}" cy="${sh.cy}" rx="${sh.rx}" ry="${sh.ry}"`;
  return `${geo} fill="${col}"${sh.bare ? "" : ` stroke="${COL.K}" stroke-width="${SW}" stroke-linejoin="round"`}${tf}/>`;
}

// 16 rays from the centre, so the sunburst looks the same turned round.
const RAYS = Array.from({ length: 16 }, (_, i) => { const [x0, y0] = pt(30, 42, 60, i * 22.5), [x1, y1] = pt(30, 42, 60, i * 22.5 + 11.25); return `<path d="M30 42L${x0} ${y0}L${x1} ${y1}Z"/>`; }).join("");
const HOLO = ["#ff9ec7", "#ffe58a", "#9ff5c8", "#9fd2ff", "#d6a8ff"];
const DEFS = `<defs><clipPath id="ca-card"><rect x=".6" y=".6" width="58.8" height="82.8" rx="5"/></clipPath>` +
  `<radialGradient id="ca-fadeg" cx="30" cy="42" r="52" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></radialGradient>` +
  `<mask id="ca-fade" maskUnits="userSpaceOnUse" x="0" y="0" width="60" height="84"><rect width="60" height="84" fill="url(#ca-fadeg)"/></mask>` +
  `<linearGradient id="ca-holo" x1="0" y1="0" x2="1" y2="1">${[...HOLO, ...HOLO, HOLO[0]].map((c, i) => `<stop offset="${r2(i / 10)}" stop-color="${c}"/>`).join("")}</linearGradient>` +
  `<linearGradient id="ca-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
function ensureDefs() {
  if (typeof document === "undefined" || document.getElementById("ca-defs")) return;
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.id = "ca-defs";
  el.setAttribute("aria-hidden", "true");
  el.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
  el.innerHTML = DEFS;
  (document.body ?? document.documentElement).append(el);
}

// Rings: discs growing by 1.32 each step, the suit's two tones in turn, from far past the card's corners down to a
// speck. Scaling them by 1.32² lands each ring on the next ring but one, so on a 2 they ripple outward without a seam.
const rings = (S) => Array.from({ length: 20 }, (_, i) => { const k = 13 - i; return `<circle cx="30" cy="42" r="${r2(2.4 * 1.32 ** k)}" fill="${k % 2 ? S.mid : S.tint}"/>`; }).join("");
const RANKS = ["J", "Q", "K", "A", "2"];
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const FLIP = `transform="rotate(180 30 42)"`;

// The whole face (under the corner indexes) of a full-art card: rank 8-12 (J Q K A 2), suit 0-3. "" when not drawn yet.
export function fullFace(theme, rank, suit) {
  const t = FULL[theme], ck = `${suit}:${RANKS[rank - 8]}`, e = t?.cards[ck], art = Array.isArray(e) ? e : e?.art;
  if (!art) return "";
  ensureDefs();
  const S = t.suits[suit], ink = RED(suit) ? "#a63a30" : "#262833", two = rank === 12;
  const part = (at) => art.filter((sh) => sh.at === at).map(shape).join("");
  const half = part(undefined);
  const name = (themeOf(theme)?.cards?.[ck] ?? "").toUpperCase();
  const long = name.length * 3.9 > 42 ? ` textLength="42" lengthAdjust="spacingAndGlyphs"` : "";
  const title = name ? `<text class="ttl" transform="translate(10.4 79) rotate(-90)" font-size="6.8" letter-spacing=".5" fill="${ink}"${long}>${esc(name)}</text>` : "";
  return `<g class="art art-${theme} full">` +
    `<rect x=".6" y=".6" width="58.8" height="82.8" rx="5" fill="${S.tint}"/>` +
    `<g clip-path="url(#ca-card)"><g mask="url(#ca-fade)">${t.bg === "rings" ? `<g class="ca-rings${two ? " ripple" : ""}">${rings(S)}</g>` : `<g class="ca-rays${two ? " spin" : ""}" fill="${S.mid}">${RAYS}</g>`}</g>` +
    `<rect x=".6" y=".6" width="15" height="82.8" fill="${ink}" opacity=".08"/><rect x="44.4" y=".6" width="15" height="82.8" fill="${ink}" opacity=".08"/></g>` +
    `<path d="M16 44.33L44 39.67" stroke="${ink}" stroke-width="1.3" stroke-linecap="round"/>` +
    (e.k ? `<g transform="translate(30 42) scale(${e.k}) translate(-30 -42)">` : "<g>") + `${part("back")}${half}<g ${FLIP}>${half}</g>${part("front")}</g>` +
    (two ? `<g class="ca-holo" clip-path="url(#ca-card)"><rect class="ca-rb" x="-30" y="-42" width="120" height="168" fill="url(#ca-holo)"/><rect class="ca-sh" width="60" height="84" fill="url(#ca-sheen)"/></g>` : "") +
    `${title}<g ${FLIP}>${title}</g><rect class="edge" x=".6" y=".6" width="58.8" height="82.8" rx="5"/></g>`;
}

// Full-art styles: the card's outline on top of the art (it carries the selected highlight), the side titles' font,
// the 2s' turning rays and holo, and the 2's clouds puffing out when it lands on the pile (card-art.js runs the
// same --el clock for every theme's 2).
export const FULL_CSS = `
.card .edge { fill: none; stroke: #3a352e; stroke-width: 1; pointer-events: none; }
.card.selected .edge { stroke: #dca457; stroke-width: 3.5; } .decks2 .card .edge { stroke: none; }
.card .ttl { font-family: "Big Shoulders Display", Impact, sans-serif; font-weight: 800; }
.card .ca-rays.spin { transform-origin: 30px 42px; animation: ca-spin 30s linear infinite; }
.card .ca-rings.ripple { transform-origin: 30px 42px; animation: ca-ripple 5s linear infinite; }
.card .ca-rb { mix-blend-mode: multiply; opacity: .38; animation: ca-rb 7s ease-in-out infinite alternate; }
.card .ca-sh { mix-blend-mode: soft-light; opacity: .6; animation: ca-sh 3.6s ease-in-out infinite; }
:is(.play.land, .play2) .card .fx2-full .puff { transform-origin: 50% 100%; animation: ca-puff 1.1s cubic-bezier(.3,1.5,.5,1) calc(450ms - var(--el, 0ms)) both; }
:is(.play.land, .play2) .card .fx2-full .pop { transform-origin: 50% 50%; animation: ca-puff .9s cubic-bezier(.3,1.5,.5,1) calc(450ms - var(--el, 0ms)) both; }
:is(.play.land, .play2) .card .fx2-full .spill { transform-origin: 50% 50%; animation: ca-spill .6s cubic-bezier(.25,1.3,.5,1) calc(450ms + var(--d, 0ms) - var(--el, 0ms)) both; }
.card .fx2-full .wisp { opacity: 0; }
:is(.play.land, .play2) .card .fx2-full .wisp { animation: ca-wisp 1.1s ease-out calc(450ms + var(--d, 0ms) - var(--el, 0ms)) both; }
:is(.play.land, .play2) .card .fx2-full .steam { transform-origin: 50% 100%; animation: ca-steam 1.2s ease-out calc(950ms - var(--el, 0ms)) both; }
:is(.play.land, .play2) .card .fx2-full .fly { transform-origin: 50% 50%; animation: ca-fly 1.3s ease-out calc(450ms - var(--el, 0ms)) both; }
@keyframes ca-spin { to { transform: rotate(360deg); } }
@keyframes ca-rb { from { transform: translate(-28px, -40px); } to { transform: none; } }
@keyframes ca-sh { 0% { transform: translate(-60px, -84px); } 60%, 100% { transform: translate(60px, 84px); } }
@keyframes ca-puff { 0% { transform: scale(.2); opacity: 0; } 55% { transform: scale(1.18); opacity: 1; } 100% { transform: none; } }
@keyframes ca-spill { 0% { transform: translate(var(--dx), var(--dy)) scale(.3) rotate(-120deg); opacity: 0; } 20% { opacity: 1; } 100% { transform: none; } }
@keyframes ca-wisp { 0% { transform: translateY(4px); opacity: 0; } 30% { opacity: 1; } 100% { transform: translateY(-7px); opacity: 0; } }
@keyframes ca-steam { 0% { transform: translateY(6px) scale(.2); opacity: 0; } 40% { opacity: 1; } 100% { transform: none; } }
@keyframes ca-ripple { to { transform: scale(1.7424); } }
@keyframes ca-fly { 0% { transform: translate(var(--dx), var(--dy)); opacity: 0; } 10% { opacity: 1; } 35% { transform: none; } 45% { transform: rotate(4deg); } 55% { transform: rotate(-3deg); } 65% { transform: rotate(2deg); } 78% { transform: rotate(-1deg); } 100% { transform: none; } }
@media (prefers-reduced-motion: reduce) { .card .ca-rays, .card .ca-rings, .card .ca-holo * { animation: none !important; } }
`;
