// Full-screen bomb animations (mockup, camera views only). "nuke": a bomb drops onto the table, flash, shockwave,
// mushroom cloud. "flip": whoever played it flips the table away from them and the cards rain onto the ground.
// They run in an overlay outside #screen with the Web Animations API, so a re-render of the table mid-way can't cut
// them short; the real table is only hidden (html.fx-flip) while its stand-in is in the air.
import { cardSvg } from "./cards-svg.js";

export const BOMB_FX = ["nuke", "flip"];
const INK = "#2e2c33";
const NUKE = `<svg viewBox="0 0 40 80" aria-hidden="true"><g stroke="${INK}" stroke-width="2" stroke-linejoin="round">
  <path d="M8 52L1 70L11 64ZM32 52L39 70L29 64ZM16 64L20 78L24 64Z" fill="#c9392f"/>
  <path d="M20 4C30 4 32 20 32 40C32 56 27 66 20 66C13 66 8 56 8 40C8 20 10 4 20 4Z" fill="#6b7a45"/></g>
  <circle cx="20" cy="36" r="8.5" fill="#ffd23f"/><g fill="${INK}"><path d="M20 36L15.5 28.2A9 9 0 0 1 24.5 28.2Z"/>
  <path d="M20 36L15.5 28.2A9 9 0 0 1 24.5 28.2Z" transform="rotate(120 20 36)"/><path d="M20 36L15.5 28.2A9 9 0 0 1 24.5 28.2Z" transform="rotate(240 20 36)"/></g>
  <circle cx="20" cy="36" r="2.2" fill="#ffd23f" stroke="${INK}" stroke-width="1"/></svg>`;
const CLOUD = `<svg viewBox="0 0 200 230" aria-hidden="true"><defs>
  <radialGradient id="cap" cx="50%" cy="65%" r="60%"><stop offset="0" stop-color="#ffd27a"/><stop offset=".45" stop-color="#ff8a3d"/><stop offset="1" stop-color="#7d6a62"/></radialGradient>
  <linearGradient id="stem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a4a"/><stop offset="1" stop-color="#8d7a70"/></linearGradient></defs>
  <ellipse cx="100" cy="214" rx="86" ry="16" fill="#8d7a70" opacity=".85"/>
  <path d="M84 216C88 170 90 132 92 104H108C110 132 112 170 116 216Z" fill="url(#stem)"/>
  <ellipse cx="100" cy="150" rx="34" ry="9" fill="#a8897a" opacity=".9"/>
  <g fill="url(#cap)"><circle cx="100" cy="72" r="50"/><circle cx="58" cy="88" r="32"/><circle cx="142" cy="88" r="32"/>
  <circle cx="78" cy="48" r="30"/><circle cx="124" cy="46" r="30"/><circle cx="100" cy="30" r="26"/></g></svg>`;

const make = (parent, cls, html = "", style = {}) => {
  const e = document.createElement("div");
  e.className = cls;
  e.innerHTML = html;
  Object.assign(e.style, style);
  parent.append(e);
  return e;
};
const shake = (strength, ms) => document.getElementById("screen")?.animate(
  [0, 1, 2, 3, 4, 5, 6].map((k) => ({ translate: k === 6 ? "0 0" : `${(k % 2 ? -1 : 1) * strength * (1 - k / 7)}px ${(k % 3 - 1) * strength * 0.6}px` })),
  { duration: ms, easing: "linear" });

// kind: "nuke" or "flip". ring: the table's .ring; seatEl: the bomber's .pod (flip throws away from it); cards: the bomb's cards.
export function bombFx(kind, { ring, seatEl = null, cards = [] }) {
  const disc = ring?.querySelector(".disc");
  if (!disc || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = disc.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const layer = make(document.body, `bombfx ${kind}`, "", { perspectiveOrigin: `${cx}px ${cy}px` });
  const later = (ms, f) => setTimeout(f, ms);
  if (kind === "nuke") {
    const bomb = make(layer, "nuke", NUKE, { left: `${cx}px`, top: `${cy}px` });
    bomb.animate([{ transform: `translate(-50%, ${-cy - 160}px) rotate(172deg)` }, { transform: "translate(-50%, -60%) rotate(184deg)" }],
      { duration: 700, easing: "cubic-bezier(.55, 0, 1, .9)", fill: "forwards" });
    later(700, () => {
      bomb.remove();
      make(layer, "flash", "", { "--x": `${cx}px`, "--y": `${cy}px` }).animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 650, fill: "forwards" });
      const wave = make(layer, "wave", "", { left: `${cx}px`, top: `${cy}px` });
      wave.animate([{ transform: "scale(.2)", opacity: 1 }, { transform: "scale(16)", opacity: 0 }], { duration: 900, easing: "cubic-bezier(.2, .7, .3, 1)", fill: "forwards" });
      const cloud = make(layer, "cloud", CLOUD, { left: `${cx}px`, top: `${cy + r.height * 0.12}px` });
      cloud.animate([
        { transform: "scale(.15, .05)", opacity: 1 },
        { transform: "scale(.7, .8) translateY(0)", opacity: 1, offset: 0.25 },
        { transform: "scale(1, 1) translateY(-30px)", opacity: 1, offset: 0.65 },
        { transform: "scale(1.15, 1.1) translateY(-60px)", opacity: 0 },
      ], { duration: 2300, easing: "cubic-bezier(.2, .7, .3, 1)", fill: "forwards" });
      make(layer, "bang", "BOMB!").animate([{ transform: "scale(.2) rotate(-10deg)", opacity: 0 }, { transform: "scale(1.15) rotate(-4deg)", opacity: 1, offset: 0.15 },
        { transform: "scale(1) rotate(-4deg)", opacity: 1, offset: 0.75 }, { transform: "scale(1.05) rotate(-4deg)", opacity: 0 }], { duration: 1500, fill: "forwards" });
      shake(14, 650);
    });
    later(3200, () => layer.remove());
    return;
  }
  // flip: away from the bomber (straight up if we can't find them)
  const s = seatEl?.getBoundingClientRect();
  let vx = s ? cx - (s.left + s.width / 2) : 0, vy = s ? cy - (s.top + s.height / 2) : -1;
  const len = Math.hypot(vx, vy) || 1;
  vx /= len; vy /= len;
  const cs = getComputedStyle(disc);
  const table = make(layer, "fliptable", "", { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
    background: cs.background, borderColor: cs.borderTopColor, borderStyle: "solid", borderWidth: `${Math.max(4, parseFloat(cs.borderTopWidth) * 0.8)}px` });
  document.documentElement.classList.add("fx-flip");
  seatEl?.querySelector(".face")?.animate([{ transform: "none" }, { transform: `translate(${vx * 10}px, -16px) scale(1.25) rotate(${vx > 0 ? 10 : -10}deg)`, offset: 0.3 }, { transform: "none" }],
    { duration: 800, easing: "ease-out" });
  const axis = `${-vy}, ${vx}, 0`;
  table.animate([
    { transform: "none" },
    { transform: `translate(${vx * 20}px, ${vy * 20 - 50}px) rotate3d(${axis}, 75deg)`, offset: 0.25 },
    { transform: `translate(${vx * innerWidth * 1.2}px, ${vy * innerHeight * 1.3 - 120}px) rotate3d(${axis}, 280deg) rotate(${vx * 120}deg)` }, // off screen
  ], { duration: 1150, delay: 180, easing: "cubic-bezier(.4, 0, .9, .7)", fill: "forwards" });
  make(layer, "bang flipsays", "(╯°□°)╯︵ ┻━┻").animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.08)", opacity: 1, offset: 0.15 },
    { transform: "scale(1)", opacity: 1, offset: 0.75 }, { transform: "scale(1)", opacity: 0 }], { duration: 1800, fill: "forwards" });
  shake(7, 400);
  // the cards: the bomb's own plus a shower more, up off the table and down onto the floor
  const ids = [...cards, ...Array.from({ length: 26 - cards.length }, () => Math.floor(Math.random() * 104))];
  const flyers = ids.map((id, k) => {
    const c = make(layer, "fxcard", cardSvg(id), { left: `${cx + (Math.random() - 0.5) * r.width * 0.5}px`, top: `${cy + (Math.random() - 0.5) * r.height * 0.4}px` });
    const dx = (Math.random() - 0.5) * innerWidth * 0.95 + vx * 140, h = 120 + Math.random() * 240;
    const ground = innerHeight - 40 - Math.random() * 120 - cy, rot = (Math.random() - 0.5) * 1000;
    const at = (x, y, a) => `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${a}deg)`;
    c.animate([
      { transform: at(0, 0, 0), easing: "cubic-bezier(.2, .8, .4, 1)" },
      { transform: at(dx * 0.45, -h, rot * 0.5), offset: 0.36, easing: "cubic-bezier(.55, 0, .95, .55)" },
      { transform: at(dx, ground, rot), offset: 0.86, easing: "ease-out" },
      { transform: at(dx * 1.05, ground, rot + 10) },
    ], { duration: 1300 + Math.random() * 450, delay: 150 + k * 12 + Math.random() * 120, fill: "both" });
    return c;
  });
  later(2900, () => {
    flyers.forEach((c) => c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: "forwards" }));
    document.documentElement.classList.replace("fx-flip", "fx-flip-back"); // the table is set back up
  });
  later(3500, () => { layer.remove(); document.documentElement.classList.remove("fx-flip-back"); });
}
