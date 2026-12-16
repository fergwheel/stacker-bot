// Pool Float's easter egg: tap the lady in the inner tube five times in a row and her bikini top floats off (she
// covers up with her arms: skins/pool-lady-off.svg). "In a row" = no tap anywhere else between them and no more than
// GAP_MS between one and the next; otherwise the count starts over. Each tap wobbles her and splashes a ripple so you can
// tell it counted. Yours only and only on this page: nothing is sent or saved, and changing the scene or reloading puts
// her top back on. She is drawn here, not in the scene (skins.css #poollady), so she can be tapped; the hit area is the
// round ring under her, and only where nothing of the page covers her.
export const TAPS = 5;
export const GAP_MS = 2000;

// The counting, apart from the page so it can be tested: tap(now) → how many in a row so far, counting this one;
// a TAPS-th returns TAPS and starts over. miss() is a tap anywhere else.
export function tapCounter(need = TAPS, gap = GAP_MS) {
  let n = 0, last = -Infinity;
  return {
    tap(now) {
      n = now - last <= gap ? n + 1 : 1;
      last = now;
      if (n < need) return n;
      n = 0; last = -Infinity;
      return need;
    },
    miss() { n = 0; last = -Infinity; },
    get count() { return n; },
  };
}

// She sits behind the page (z-index -1), so the page's own boxes (body, #screen, wrappers) are over her even where you
// can see her: a tap counts as hers when every element over her ring at that point paints nothing there and is no
// control. Anything drawn over her (a panel, a card, a button, a line of text) keeps the tap for itself.
const CONTROL = "a, button, input, select, textarea, label, summary, svg, img, canvas, video, [data-act], [role], [tabindex], [contenteditable]";
function seeThrough(el) {
  if (el === document.documentElement || el === document.body) return true;
  if (el.closest(CONTROL)) return false;
  if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
  const cs = getComputedStyle(el);
  const clear = (c) => c === "transparent" || /^rgba\(.*,\s*0\)$/.test(c);
  return clear(cs.backgroundColor) && cs.backgroundImage === "none" && cs.boxShadow === "none" && (cs.backdropFilter ?? "none") === "none"
    && ["Top", "Right", "Bottom", "Left"].every((s) => cs[`border${s}Style`] === "none" || parseFloat(cs[`border${s}Width`]) === 0 || clear(cs[`border${s}Color`]));
}

function init() {
  const root = document.documentElement;
  const lady = Object.assign(document.createElement("div"), { id: "poollady" });
  lady.setAttribute("aria-hidden", "true");
  const hit = document.createElement("i"); // the tappable circle over her ring
  lady.append(hit);
  document.body.append(lady);
  const count = tapCounter();
  const replay = (cls) => { lady.classList.remove(cls); void lady.offsetWidth; lady.classList.add(cls); };
  const reset = () => { count.miss(); lady.classList.remove("tap", "off", "won"); };
  // capture, so a tap elsewhere still breaks the run when that control stops the event
  document.addEventListener("pointerdown", (e) => {
    if (root.dataset.skin !== "pool") return;
    const stack = document.elementsFromPoint(e.clientX, e.clientY), k = stack.indexOf(hit);
    if (k < 0 || !stack.slice(0, k).every(seeThrough)) { count.miss(); return; }
    if (lady.classList.contains("off")) { replay("tap"); return; } // already off: she just bobs
    if (count.tap(performance.now()) === TAPS) { lady.classList.add("off"); replay("won"); }
    replay("tap");
  }, true);
  new MutationObserver(reset).observe(root, { attributes: true, attributeFilter: ["data-skin"] });
}

if (typeof document !== "undefined") init();
