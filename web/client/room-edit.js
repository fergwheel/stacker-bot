// A layout tool for the Casino's room, for whoever is drawing it, not for players: open the app with ?roomedit in the
// address (http://localhost:8081/?roomedit) and a panel lets you drag the room's pieces (the roulette and blackjack
// tables, each side's strip of people and lamps) where you want them, and size them all together. It reads the room
// from skins.css's [data-skin="casino"]::after rule, shows your arrangement live (an !important copy of that rule) and
// keeps it in this browser (localStorage "roomEdit"), and gives the rule to paste back into skins.css. Without
// ?roomedit this file does nothing.
const ON = typeof location !== "undefined" && new URLSearchParams(location.search).has("roomedit");
if (ON) start();

async function start() {
  const css = await (await fetch("/skins.css")).text();
  const rule = css.match(/\[data-skin="casino"\]::after \{([^}]*)\}/)?.[1] ?? "";
  // each layer: url(/skins/x.svg) left|right <x>vh top <y>vh / auto <h>vh no-repeat
  const base = [...rule.matchAll(/url\((\/skins\/[a-z-]+\.svg)\) (left|right) (-?[\d.]+)vh top (-?[\d.]+)vh \/ auto ([\d.]+)vh no-repeat/g)]
    .map(([, url, side, x, y, h]) => ({ url, side, x: Number(x), y: Number(y), h: Number(h) }));
  if (!base.length) return console.warn("room-edit: no Casino room rule found in skins.css");
  for (const p of base) { // the picture's width per unit of height, from its viewBox
    const vb = (await (await fetch(p.url)).text()).match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/);
    p.ar = vb ? Number(vb[1]) / Number(vb[2]) : 1;
  }
  const NAMES = { "casino-roulette": "Roulette", "casino-blackjack": "Blackjack", "casino-people-l": "People, left", "casino-people-r": "People, right", "casino-lamps-l": "Lamp, left", "casino-lamps-r": "Lamp, right" };
  const nameOf = (p) => NAMES[p.url.slice(7, -4)] ?? p.url.slice(7, -4);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("roomEdit") ?? "{}"); } catch { /* bad or no save: start from the CSS */ }
  // an arrangement saved against an older room rule (since baked into skins.css, or changed) would pile on top of it
  if (saved.base !== rule) saved = {};
  const pieces = base.map((p) => ({ ...p, ...(saved.pieces?.[p.url] ?? {}) }));
  let scale = saved.scale ?? 1, outlines = true;
  const r1 = (v) => Math.round(v * 100) / 100;

  const style = document.createElement("style");
  document.head.append(style);
  const layer = (p) => `url(${p.url}) ${p.side} ${r1(p.x)}vh top ${r1(p.y)}vh / auto ${r1(p.h * scale)}vh no-repeat`;
  const ruleText = () => `[data-skin="casino"]::after { z-index: -2; background: ${pieces.map(layer).join(",\n  ")}; will-change: transform; }`;

  const ui = document.createElement("div");
  ui.id = "roomedit";
  ui.innerHTML = `<style>
#roomedit { position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; font: 600 13px/1.3 system-ui, sans-serif; color: #f3ead2; }
#roomedit .re-h { position: absolute; box-sizing: border-box; border: 2px dashed rgba(255, 214, 120, .9); background: rgba(255, 214, 120, .08); pointer-events: auto; touch-action: none; cursor: grab; }
#roomedit .re-h.drag { cursor: grabbing; background: rgba(255, 214, 120, .2); }
#roomedit .re-h b { position: absolute; left: 4px; top: 4px; padding: 1px 6px; border-radius: 6px; background: rgba(40, 30, 20, .85); white-space: nowrap; }
#roomedit .re-h.strip { border-style: dotted; background: transparent; }
#roomedit.hide .re-h { display: none; }
#roomedit .re-p { position: absolute; left: 50%; bottom: 10px; translate: -50% 0; width: min(330px, 92vw); padding: 10px 12px; border-radius: 12px; pointer-events: auto;
  background: rgba(30, 24, 20, .94); box-shadow: 0 0 0 1px rgba(255, 214, 120, .4), 0 12px 30px rgba(0, 0, 0, .5); }
#roomedit .re-p.min > :not(.re-t) { display: none; }
#roomedit .re-t { display: flex; align-items: center; gap: 6px; cursor: move; touch-action: none; user-select: none; }
#roomedit .re-t span { flex: 1; } #roomedit button { font: inherit; color: inherit; background: rgba(255, 255, 255, .1); border: 1px solid rgba(255, 214, 120, .4); border-radius: 8px; padding: 4px 8px; cursor: pointer; }
#roomedit label { display: flex; align-items: center; gap: 8px; margin: 8px 0 6px; } #roomedit input[type=range] { flex: 1; }
#roomedit .re-p.css textarea { display: block; } #roomedit .re-row { display: flex; flex-wrap: wrap; gap: 6px; } #roomedit p { margin: 6px 0 0; font-weight: 400; color: #cfc6ae; }
#roomedit textarea { display: none; width: 100%; box-sizing: border-box; height: 74px; margin-top: 8px; font: 11px/1.35 ui-monospace, monospace; color: #e9e1c8; background: rgba(0, 0, 0, .3); border: 1px solid rgba(255, 214, 120, .25); border-radius: 6px; }
</style><div class="re-p"><div class="re-t"><span>Arrange the Casino room</span><button type="button" data-a="min">–</button></div>
<p>Drag a dashed piece. Size scales them all, so the people stay one size. Drag this bar to move the panel.</p>
<label>Size <input type="range" min="60" max="160" step="1" value="${Math.round(scale * 100)}"><output>${Math.round(scale * 100)}%</output></label>
<div class="re-row"><button type="button" data-a="outlines">Hide outlines</button><button type="button" data-a="wear">Show Casino here</button><button type="button" data-a="reset">Reset</button><button type="button" data-a="copy">Copy CSS</button></div>
<textarea readonly spellcheck="false"></textarea></div>`;
  document.body.append(ui);
  const panel = ui.querySelector(".re-p"), text = ui.querySelector("textarea"), range = ui.querySelector("input"), out = ui.querySelector("output");
  const handles = pieces.map((p) => {
    const h = document.createElement("div");
    h.className = `re-h${p.h >= 90 ? " strip" : ""}`;
    h.innerHTML = `<b style="${p.h >= 90 ? "top: 40%" : ""}">${nameOf(p)}</b>`;
    ui.prepend(h); // strips first, so a table's handle lies over the strip behind it
    return h;
  });
  // the big strips go under the tables' handles
  pieces.forEach((p, i) => { if (p.h < 90) ui.insertBefore(handles[i], panel); });

  const apply = () => {
    style.textContent = `html[data-skin="casino"]::after { background: ${pieces.map(layer).join(", ")} !important; }`;
    const vh = innerHeight / 100;
    pieces.forEach((p, i) => {
      const w = p.h * scale * p.ar * vh, hgt = p.h * scale * vh;
      const left = p.side === "left" ? p.x * vh : innerWidth - p.x * vh - w;
      // a strip's people keep to its outer third (the screen's edge): grab it there, so the two strips don't cover the screen
      const grab = p.h >= 90 ? w * 0.34 : w, gl = p.side === "left" ? left : left + w - grab;
      Object.assign(handles[i].style, { left: `${gl}px`, top: `${p.y * vh}px`, width: `${grab}px`, height: `${hgt}px` });
    });
    text.value = ruleText();
    localStorage.setItem("roomEdit", JSON.stringify({ base: rule, scale, pieces: Object.fromEntries(pieces.map((p) => [p.url, { x: p.x, y: p.y }])), css: ruleText() }));
  };

  handles.forEach((h, i) => h.addEventListener("pointerdown", (e) => {
    e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add("drag");
    const p = pieces[i], vh = innerHeight / 100, x0 = p.x, y0 = p.y, sx = e.clientX, sy = e.clientY;
    const move = (m) => { const dx = (m.clientX - sx) / vh, dy = (m.clientY - sy) / vh; p.x = x0 + (p.side === "left" ? dx : -dx); p.y = y0 + dy; apply(); };
    const up = () => { h.classList.remove("drag"); h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); };
    h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
  }));
  const title = ui.querySelector(".re-t"); // move the panel itself out of the way by its title bar
  title.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    e.preventDefault(); title.setPointerCapture(e.pointerId);
    const r = panel.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
    const move = (m) => Object.assign(panel.style, { left: `${m.clientX - ox}px`, top: `${m.clientY - oy}px`, bottom: "auto", translate: "0 0" });
    const up = () => { title.removeEventListener("pointermove", move); title.removeEventListener("pointerup", up); };
    title.addEventListener("pointermove", move); title.addEventListener("pointerup", up);
  });
  range.addEventListener("input", () => { scale = range.value / 100; out.textContent = `${range.value}%`; apply(); });
  ui.addEventListener("click", (e) => {
    const a = e.target.closest("button")?.dataset.a;
    if (a === "min") panel.classList.toggle("min");
    if (a === "outlines") { outlines = !outlines; ui.classList.toggle("hide", !outlines); e.target.textContent = outlines ? "Hide outlines" : "Show outlines"; }
    if (a === "wear") { // preview Casino in this tab whatever you wear, until a reload
      const root = document.documentElement; root.dataset.skin = "casino";
      new MutationObserver(() => { if (root.dataset.skin !== "casino") root.dataset.skin = "casino"; }).observe(root, { attributes: true, attributeFilter: ["data-skin"] });
    }
    if (a === "reset") { base.forEach((b, i) => Object.assign(pieces[i], { x: b.x, y: b.y })); scale = 1; range.value = 100; out.textContent = "100%"; apply(); }
    if (a === "copy") { panel.classList.add("css"); text.select(); navigator.clipboard?.writeText(text.value).catch(() => document.execCommand("copy")); e.target.textContent = "Copied"; setTimeout(() => (e.target.textContent = "Copy CSS"), 1200); }
  });
  addEventListener("resize", apply);
  apply();
}
