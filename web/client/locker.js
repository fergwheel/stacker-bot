// Locker (#locker): build your avatar from parts, pick a premade skin, equip face-card sets per suit, open crates.
// The server holds what you own and what you wear (server/locker.js); this module keeps the screen's own state and
// draws it. app.js routes #locker here: lockerHtml() for the screen, onLockerClick() for its buttons, onLocker()
// for each "locker" message. The crate opening runs in its own overlay (#crateview) so screen re-renders leave it be.
import { avatarSvg } from "./avatars.js";
import { cardSvg, setCardThemes } from "./cards-svg.js";
import { CRATES, CUSTOM_START, DEFAULT_LOOK, ITEMS, LOOT, RARITIES, RARITY_NAME, SLOTS, SLOT_NAME, SUIT_NAMES, SUIT_SYMS, THEMES, bases, cleanLook, hatAllowed, owns, partsOf, reelItems } from "./cosmetics.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pref = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };

// data: the last "locker" message (undefined until it comes). draft: the look being edited; it is saved as you go.
const L = { data: undefined, tab: "build", slot: "skin", suit: 0, draft: null, cards: null, saveTimer: 0, note: null, send: () => {} };
const owned = () => new Set(L.data?.owned ?? []);

// Card sets apply as soon as we know them: from the last visit at once, then from the server.
try { const c = JSON.parse(pref.get("cardThemes")); if (c) setCardThemes(c); } catch { /* none saved */ }

// ---------- icons ----------
const card = (rank, suit) => rank * 8 + suit * 2 + 1;
// The bust a part's tile shows: a neutral mannequin wearing just that part, cropped to where the part is.
const MANNEQUIN = { base: "custom", skin: "light", eyes: "dots", mouth: "smile", face: "none", hair: "none", hairColor: "brown", outfit: "plain", hat: "none", glasses: "none" };
const CROP = { skin: "6 4 52 52", eyes: "14 16 36 30", mouth: "14 20 36 30", face: "12 16 40 34", glasses: "12 16 40 30", hair: "4 -2 56 56", hairColor: "8 2 48 44", hat: "4 -6 56 52", outfit: "0 18 64 46" };
export function itemIcon(id) {
  const it = ITEMS.get(id);
  if (!it) return "";
  if (it.kind === "deck") return cardSvg(card(10, it.suit), { themes: { [it.suit]: it.key } });
  if (it.kind === "base") return avatarSvg(it.key === "custom" ? { ...CUSTOM_START, base: "custom" } : it.key);
  const look = { ...MANNEQUIN, [it.slot]: it.key, ...(it.slot === "hairColor" ? { hair: "short" } : {}), ...(it.slot === "skin" ? { eyes: "none", mouth: "none" } : {}) };
  return avatarSvg(look).replace('viewBox="0 0 64 64"', `viewBox="${CROP[it.slot]}"`);
}
const tile = (id, { on = false, act = "lkPick", label = true } = {}) => {
  const it = ITEMS.get(id), have = owns(owned(), id);
  return `<button type="button" class="lktile r-${it.rarity}${on ? " on" : ""}${have ? "" : " locked"}" data-act="${act}" data-item="${esc(id)}" aria-pressed="${on}" title="${esc(it.name)}${have ? "" : ` (${RARITY_NAME[it.rarity]}, from crates)`}">` +
    `<span class="lkic">${itemIcon(id)}</span>${label ? `<span class="lkname">${esc(it.name)}</span>` : ""}${have ? "" : `<span class="lklock" aria-hidden="true">🔒</span>`}</button>`;
};

// ---------- the screen ----------
const TABS = [["build", "Build"], ["skins", "Skins"], ["cards", "Cards"], ["crates", "Crates"]];
export function lockerHtml() {
  if (L.data === undefined) return `<div class="narrow"><section class="panel"><h2>Locker</h2><p class="aside">Loading…</p></section></div>`;
  const look = L.draft, n = L.data.crates.win + L.data.crates.second;
  const tabs = `<div class="lktabs" role="tablist">${TABS.map(([k, name]) => `<button type="button" role="tab" data-act="lkTab" data-tab="${k}" aria-selected="${L.tab === k}">${name}${k === "crates" && n ? ` <b class="lkbadge">${n}</b>` : ""}</button>`).join("")}</div>`;
  const body = { build: buildPane, skins: skinsPane, cards: cardsPane, crates: cratesPane }[L.tab]();
  const have = L.data.owned.length, all = LOOT.length;
  return `<div class="locker"><section class="panel lkmain"><div class="lkhead"><div class="lkstage">${avatarSvg(look, "lkbig")}</div>
<div class="lkmeta"><h2>Locker</h2><p class="aside">${have} of ${all} unlocks · ${L.data.picked ? "everyone at your table sees this look" : "pick anything to start wearing it"}</p>
<div class="actions start"><a class="btn ghost" href="#profile">Profile</a><a class="btn ghost" href="#">Home</a></div></div></div>
${tabs}<div class="lkpane">${body}</div></section></div>`;
}
function buildPane() {
  const look = L.draft;
  const slots = `<div class="lkslots">${SLOTS.map((s) => `<button type="button" data-act="lkSlot" data-slot="${s}" aria-pressed="${L.slot === s}">${SLOT_NAME[s]}</button>`).join("")}</div>`;
  const skinNote = look.base !== "custom" && !["hat", "glasses"].includes(L.slot) ? `<p class="aside">You're wearing a premade skin. Picking a part here switches you to your own build.</p>` : "";
  const hatNote = L.slot === "hat" && !hatAllowed(look) ? `<p class="aside">This skin already wears a hat.</p>` : "";
  return slots + skinNote + hatNote + `<div class="lkgrid">${partsOf(L.slot).map((it) => tile(it.id, { on: look[L.slot] === it.key && (look.base === "custom" || ["hat", "glasses"].includes(L.slot)) })).join("")}</div>`;
}
function skinsPane() {
  const look = L.draft;
  const row = (slot) => `<h3 class="kick">${SLOT_NAME[slot]}</h3><div class="lkgrid small">${partsOf(slot).map((it) => tile(it.id, { on: look[slot] === it.key, label: false })).join("")}</div>`;
  return `<p class="aside">A premade skin instead of your own build. Hats and glasses still go on top.</p><div class="lkgrid">${bases().map((it) => tile(it.id, { on: look.base === it.key, act: "lkBase" })).join("")}</div>` +
    (hatAllowed(look) ? row("hat") : "") + row("glasses");
}
function cardsPane() {
  const s = L.suit, cur = L.cards[s];
  const suits = `<div class="lkslots">${[0, 1, 2, 3].map((k) => `<button type="button" data-act="lkSuit" data-suit="${k}" aria-pressed="${s === k}" class="${k >= 2 ? "redsuit" : ""}">${SUIT_SYMS[k]} ${SUIT_NAMES[k]}</button>`).join("")}</div>`;
  const plain = `<button type="button" class="lktile r-free${cur ? "" : " on"}" data-act="lkDeck" data-item="" aria-pressed="${!cur}"><span class="lkic">${cardSvg(card(10, s), { themes: {} })}</span><span class="lkname">Classic</span></button>`;
  const sets = THEMES.map(([k]) => tile(`deck:${k}:${s}`, { on: cur === k, act: "lkDeck" })).join("");
  const show = cur ? `<div class="lkhand play2" data-act="lkReplay" title="Tap to replay the 2">${[8, 9, 10, 11, 12].map((r) => cardSvg(card(r, s), { themes: { [s]: cur } })).join("")}</div>
<p class="aside">${esc(THEMES.find(([k]) => k === cur)[3])}. The 2 plays its animation when it lands on the pile (tap the cards to see it).</p>` : `<p class="aside">Each set redraws J, Q, K, A and 2 of one suit. Cards you're dealt and play wear your sets, and everyone at the table sees them.</p>`;
  return suits + `<div class="lkgrid">${plain}${sets}</div>` + show;
}
function cratesPane() {
  const c = L.data.crates;
  const box = (tier) => `<div class="lkcrate t-${tier}"><div class="lkbox" aria-hidden="true">${crateArt(tier)}</div><div><b>${CRATES[tier].name}</b> <span class="lkcount">×${c[tier]}</span>
<p class="aside">${tier === "win" ? "Win a match to earn one." : "Finish second in a match to earn one."}</p>
<p class="lkodds">${RARITIES.map((r) => `<span class="r-${r}">${RARITY_NAME[r]} ${CRATES[tier].odds[r]}%</span>`).join("")}</p>
<button type="button" class="btn" data-act="lkOpen" data-tier="${tier}"${c[tier] ? "" : " disabled"}>Open</button></div></div>`;
  return box("win") + box("second") + `<p class="aside">A crate never gives something you already own. Every finished match at any table counts, bots included.</p>`;
}
const crateArt = (tier) => `<svg viewBox="0 0 64 56"><path d="M6 20h52v30a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4Z" fill="${tier === "win" ? "#c8902c" : "#8d939b"}" stroke="#2e2c33" stroke-width="2"/>
<path d="M4 12h56v10H4Z" fill="${tier === "win" ? "#e4ae39" : "#b9c0c8"}" stroke="#2e2c33" stroke-width="2"/><path d="M28 12h8v42h-8Z" fill="${tier === "win" ? "#8a5a2b" : "#5f656d"}" stroke="#2e2c33" stroke-width="2"/>
<rect x="27" y="24" width="10" height="8" rx="2" fill="#f2e7c9" stroke="#2e2c33" stroke-width="1.6"/></svg>`;

// ---------- state ----------
export function lockerOpen(send) {
  L.send = send;
  send({ type: "locker" });
}
export function onLocker(m) {
  const first = L.data === undefined;
  L.data = m;
  if (first || !L.draft) { L.draft = { ...m.look }; L.cards = { ...m.cards }; }
  setCardThemes(m.cards);
  pref.set("cardThemes", JSON.stringify(m.cards));
  if (m.opened) reveal(m.opened);
}
// Every change saves after a short pause (the server drops anything you don't own).
function save() {
  clearTimeout(L.saveTimer);
  L.saveTimer = setTimeout(() => L.send({ type: "setLook", look: L.draft, cards: L.cards }), 350);
}
// Returns true when it handled the click (the caller re-renders).
export function onLockerClick(act, el) {
  if (!act?.startsWith("lk") || !L.data) return false;
  const have = owned();
  const item = el.dataset.item, it = ITEMS.get(item);
  if (it && !owns(have, item)) { L.tab = "crates"; return true; } // a locked tile: off to the crates
  if (act === "lkTab") L.tab = el.dataset.tab;
  else if (act === "lkSlot") L.slot = el.dataset.slot;
  else if (act === "lkSuit") L.suit = +el.dataset.suit;
  else if (act === "lkPick") {
    const custom = !["hat", "glasses"].includes(it.slot);
    L.draft = cleanLook({ ...L.draft, ...(custom ? { base: "custom" } : {}), [it.slot]: it.key }, have);
    save();
  } else if (act === "lkBase") { L.draft = cleanLook({ ...L.draft, base: it.key }, have); save(); }
  else if (act === "lkDeck") { L.cards = { ...L.cards, [L.suit]: it ? it.key : null }; setCardThemes(L.cards); save(); }
  else if (act === "lkReplay") { el.classList.remove("play2"); void el.offsetWidth; el.classList.add("play2"); return false; }
  else if (act === "lkOpen") { if (L.data.crates[el.dataset.tier] > 0) spin(el.dataset.tier); return false; }
  else return false;
  return true;
}

// ---------- crate opening ----------
// A strip of tiles scrolls past a centre line and slows to a stop on what you won (already rolled by the server).
const TILE = 112, WIN_AT = 44;
let view = null;
function overlay() {
  if (!view) {
    view = Object.assign(document.createElement("div"), { id: "crateview", className: "crateview", hidden: true });
    document.body.append(view);
    view.addEventListener("click", (e) => {
      const a = e.target.closest("[data-act]")?.dataset.act;
      if (a === "cvClose") view.hidden = true;
      if (a === "cvEquip") { equip(view.dataset.item); view.hidden = true; }
      if (a === "cvAgain") { const t = view.dataset.tier; view.hidden = true; if (L.data.crates[t] > 0) spin(t); }
    });
  }
  return view;
}
function spin(tier) {
  const v = overlay();
  v.hidden = false;
  v.dataset.tier = tier;
  v.innerHTML = `<div class="cvbox"><h2>${CRATES[tier].name}</h2><div class="cvreel"><div class="cvstrip"></div><i class="cvline"></i></div><p class="aside cvsub">Opening…</p><div class="actions cvwait"><button type="button" class="btn ghost" data-act="cvClose">Close</button></div></div>`;
  L.send({ type: "openCrate", tier });
}
function reveal({ tier, item }) {
  const v = overlay();
  if (v.hidden || v.dataset.tier !== tier) return;
  v.querySelector(".cvwait")?.remove(); // the Close shown while waiting (an error or a dropped socket never reveals)
  if (!item) {
    v.querySelector(".cvsub").textContent = "You already own everything in this crate. Nice.";
    v.querySelector(".cvbox").insertAdjacentHTML("beforeend", `<div class="actions"><button type="button" class="btn" data-act="cvClose">Close</button></div>`);
    return;
  }
  const items = reelItems(tier, WIN_AT + 6);
  items[WIN_AT] = item;
  const strip = v.querySelector(".cvstrip");
  strip.innerHTML = items.map((id) => { const it = ITEMS.get(id); return `<div class="cvtile r-${it.rarity}"><span class="lkic">${itemIcon(id)}</span><span class="lkname">${esc(it.name)}</span></div>`; }).join("");
  const reel = v.querySelector(".cvreel"), mid = reel.clientWidth / 2;
  const jitter = (Math.random() - 0.5) * (TILE * 0.6);
  const end = -(WIN_AT * TILE + TILE / 2 - mid + jitter);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  strip.style.transform = "translateX(0)";
  void strip.offsetWidth;
  strip.style.transition = reduce ? "none" : "transform 6s cubic-bezier(.08,.62,.14,1)";
  strip.style.transform = `translateX(${end}px)`;
  v.querySelector(".cvsub").textContent = "";
  const done = () => {
    const it = ITEMS.get(item);
    strip.children[WIN_AT].classList.add("won");
    v.dataset.item = item;
    const more = L.data.crates[tier] > 0;
    v.querySelector(".cvbox").insertAdjacentHTML("beforeend", `<div class="cvwon r-${it.rarity}"><span class="kick">${RARITY_NAME[it.rarity]}</span><b>${esc(it.name)}</b>${it.kind === "deck" ? `<span class="aside">${esc(it.blurb)}</span>` : ""}</div>
<div class="actions"><button type="button" class="btn" data-act="cvEquip">${it.kind === "deck" ? "Equip" : "Wear it"}</button>${more ? `<button type="button" class="btn ghost" data-act="cvAgain">Open another</button>` : ""}<button type="button" class="btn ghost" data-act="cvClose">Close</button></div>`);
  };
  if (reduce) done();
  else strip.addEventListener("transitionend", done, { once: true });
}
function equip(id) {
  const it = ITEMS.get(id);
  if (!it) return;
  if (it.kind === "deck") { L.cards = { ...L.cards, [it.suit]: it.key }; L.suit = it.suit; L.tab = "cards"; setCardThemes(L.cards); }
  else if (it.kind === "base") { L.draft = { ...L.draft, base: it.key }; L.tab = "skins"; }
  else { L.draft = { ...L.draft, ...(["hat", "glasses"].includes(it.slot) ? {} : { base: "custom" }), [it.slot]: it.key }; L.tab = "build"; L.slot = it.slot; }
  L.draft = cleanLook(L.draft, owned());
  save();
  dispatchEvent(new Event("lockerchange")); // app.js re-renders
}

// A note after a match: which crate you just earned. Tapping it calls go() (app.js: leave the table, open #locker).
export function crateNote(tier, go) {
  let n = document.getElementById("cratenote");
  if (!n) { n = Object.assign(document.createElement("a"), { id: "cratenote", className: "cratenote", href: "#locker" }); document.body.append(n); n.addEventListener("click", (e) => { e.preventDefault(); L.tab = "crates"; n.hidden = true; n._go?.(); }); }
  n._go = go;
  n.innerHTML = `<span class="lkbox" aria-hidden="true">${crateArt(tier)}</span><span><b>${CRATES[tier].name}!</b> Tap to open it in your Locker.</span>`;
  n.hidden = false;
  clearTimeout(n._t);
  n._t = setTimeout(() => (n.hidden = true), 9000);
}
export const lockerLook = () => L.data?.look ?? DEFAULT_LOOK;
