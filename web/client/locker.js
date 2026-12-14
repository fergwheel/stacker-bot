// Locker (#locker): build your avatar from parts, pick a premade skin, choose each face card's theme, open winner's
// crates and card packs. The server holds what you own and what you wear (server/locker.js); this module keeps the
// screen's own state and draws it. app.js routes #locker here: lockerHtml() for the screen, onLockerClick() for its
// buttons, onLocker() for each "locker" message. Openings run in their own overlays (#crateview: the winner's crate
// reel; #packview: ripping a card pack) so screen re-renders leave them be.
import { avatarSvg } from "./avatars.js";
import { cardBackSvg, cardSvg, hasArt, setCardThemes } from "./cards-svg.js";
import { CARD_KEYS, CARD_LOOT, CARD_RANKS, CRATES, CUSTOM_START, DEFAULT_LOOK, ITEMS, LOOT, PACK_SIZE, RANK_RARITY, RANK_WORD, RARITIES, RARITY_NAME, SLOTS, SLOT_NAME, SUIT_NAMES, SUIT_SYMS, THEMES, bases, canGive, cardId, cleanCards, cleanLook, hatAllowed, isTier, owns, partsOf, reelItems, themeOf, themeProgress, themeSuitName } from "./cosmetics.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pref = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// data: the last "locker" message (undefined until it comes). draft / cards: the look and face cards being edited;
// they save as you go (pending: a save is waiting to be sent). suit / rank: the Cards tab's chosen card.
const L = { data: undefined, tab: "build", slot: "skin", suit: 0, rank: "J", draft: null, cards: null, saveTimer: 0, pending: false, flash: null, play2At: 0, send: () => {} };
const owned = () => new Set(L.data?.owned ?? []);

// Face cards apply as soon as we know them: from the last visit at once, then from the server.
try { const c = JSON.parse(pref.get("cardThemes")); if (c) setCardThemes(c); } catch { /* none saved */ }

// ---------- icons ----------
const card = (rank, suit) => rank * 8 + suit * 2 + 1;
const RANK_IX = { J: 8, Q: 9, K: 10, A: 11, 2: 12 };
// The engine card a cards-map key stands for: "0:J" → J♠.
const faceCard = (ck) => { const [s, r] = ck.split(":"); return card(RANK_IX[r], +s); };
// The bust a part's tile shows: a neutral mannequin wearing just that part, cropped to where the part is.
const MANNEQUIN = { base: "custom", skin: "light", eyes: "dots", mouth: "smile", face: "none", hair: "none", hairColor: "brown", outfit: "plain", hat: "none", glasses: "none" };
const CROP = { skin: "6 4 52 52", eyes: "14 16 36 30", mouth: "14 20 36 30", face: "12 16 40 34", glasses: "12 16 40 30", hair: "4 -2 56 56", hairColor: "8 2 48 44", hat: "4 -6 56 52", outfit: "0 18 64 46" };
export function itemIcon(id) {
  const it = ITEMS.get(id);
  if (!it) return "";
  if (it.kind === "card") return cardSvg(faceCard(it.ck), { themes: { [it.ck]: it.theme } });
  if (it.kind === "base") return avatarSvg(it.key === "custom" ? { ...CUSTOM_START, base: "custom" } : it.key);
  const look = { ...MANNEQUIN, [it.slot]: it.key, ...(it.slot === "hairColor" ? { hair: "short" } : {}), ...(it.slot === "skin" ? { eyes: "none", mouth: "none" } : {}) };
  return avatarSvg(look).replace('viewBox="0 0 64 64"', `viewBox="${CROP[it.slot]}"`);
}
const tile = (id, { on = false, act = "lkPick", label = true } = {}) => {
  const it = ITEMS.get(id), have = owns(owned(), id);
  return `<button type="button" class="lktile r-${it.rarity}${on ? " on" : ""}${have ? "" : " locked"}" data-act="${act}" data-item="${esc(id)}" aria-pressed="${on}" title="${esc(it.name)}${have ? "" : ` (${RARITY_NAME[it.rarity]}, from winner's crates)`}">` +
    `<span class="lkic">${itemIcon(id)}</span>${label ? `<span class="lkname">${esc(it.name)}</span>` : ""}${have ? "" : `<span class="lklock" aria-hidden="true">🔒</span>`}</button>`;
};
// One theme's version of a face card, in the Cards tab's picker.
const cardTile = (id, on) => {
  const it = ITEMS.get(id), t = themeOf(it.theme), have = owned().has(id);
  // A card the theme names ("Shrooms") shows that name over the theme's; otherwise the theme over its suit's name.
  const own = t.cards?.[it.ck], title = own ?? t.name, sub = own ? t.name : t.suits ? themeSuitName(t, it.suit) : "";
  return `<button type="button" class="lktile r-${it.rarity}${on ? " on" : ""}${have ? "" : " locked"}" data-act="lkCard" data-item="${esc(id)}" aria-pressed="${on}" title="${esc(it.name)}${have ? "" : ` (${RARITY_NAME[it.rarity]}, from card packs)`}">` +
    `<span class="lkic">${itemIcon(id)}</span><span class="lkname">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</span>` +
    (have ? "" : `<span class="lklock" aria-hidden="true">🔒</span><span class="lkrar">${RARITY_NAME[it.rarity]}</span>`) +
    (hasArt(it.theme, faceCard(it.ck)) ? "" : `<span class="lksoon">Art soon</span>`) + `</button>`;
};

// ---------- the screen ----------
const TABS = [["build", "Build"], ["skins", "Skins"], ["cards", "Cards"], ["crates", "Crates"]];
const unopened = () => Object.values(L.data?.crates ?? {}).reduce((a, b) => a + (b || 0), 0);
export function lockerHtml() {
  if (L.data === undefined) return `<div class="narrow"><section class="panel"><h2>Locker</h2><p class="aside">Loading…</p></section></div>`;
  const look = L.draft, n = unopened();
  const tabs = `<div class="lktabs" role="tablist">${TABS.map(([k, name]) => `<button type="button" role="tab" data-act="lkTab" data-tab="${k}" aria-selected="${L.tab === k}">${name}${k === "crates" && n ? ` <b class="lkbadge">${n}</b>` : ""}</button>`).join("")}</div>`;
  const body = { build: buildPane, skins: skinsPane, cards: cardsPane, crates: cratesPane }[L.tab]?.() ?? "";
  const have = L.data.owned.filter((id) => ITEMS.has(id)).length, all = LOOT.length;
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

// Cards: each theme's progress with "Use all"; then one suit's J Q K A 2 as slots; then the chosen slot's options.
function cardsPane() {
  const have = owned(), s = L.suit, ck = `${s}:${L.rank}`, cur = L.cards[ck];
  const mineAll = CARD_LOOT.filter((it) => have.has(it.id)).length, packs = L.data.crates.pack ?? 0;
  const empty = mineAll ? "" : `<div class="lkempty"><p><b>No themed cards yet.</b> ${packs ? `You have ${packs} card pack${packs > 1 ? "s" : ""} waiting.` : "Finish second in a match to earn a card pack, then rip it open for three face cards."}</p>` +
    (packs ? `<button type="button" class="btn" data-act="lkTab" data-tab="crates" data-flash="pack">Open a pack</button>` : "") + `</div>`;

  // Each theme is a tile: a ring for how much of it you own, its name and count, and its button underneath.
  const ring = (pct, inner, label) => `<span class="lkring" role="img" aria-label="${label}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="lkrt" cx="18" cy="18" r="15.9155"/>` +
    (pct ? `<circle class="lkrv" cx="18" cy="18" r="15.9155" stroke-dasharray="${pct} 100"/>` : "") + `</svg><b>${inner}</b></span>`;
  const allClassic = CARD_KEYS.every((k) => !L.cards[k]);
  const classic = `<div class="lktheme classic${allClassic ? " worn" : ""}">${ring(100, "Free", "Classic: free, always yours")}<b class="lkthname">Classic</b><span class="lkpct">The plain faces</span>` +
    (allClassic ? `<span class="lkinuse">✓ In use</span>` : `<button type="button" class="btn chipbtn ghost" data-act="lkUseAll" data-theme="" title="Every face card back to the plain face">Use all</button>`) + `</div>`;
  const rows = THEMES.map((t) => {
    const { have: h, total } = themeProgress(have, t.key), pct = Math.round((h / total) * 100);
    const worn = CARD_KEYS.filter((k) => L.cards[k] === t.key).length;
    const btn = !h ? `<button type="button" class="btn chipbtn ghost" data-act="lkTab" data-tab="crates" data-flash="pack" title="${esc(t.name)} cards come from card packs">Get packs</button>`
      : worn === h ? `<button type="button" class="btn chipbtn ghost" data-act="lkUseAll" data-theme="${esc(t.key)}" title="Back to the plain face for these ${h}">Take off</button>`
      : `<button type="button" class="btn chipbtn" data-act="lkUseAll" data-theme="${esc(t.key)}" title="Wear all ${h} of your ${esc(t.name)} cards">Use all</button>`;
    return `<div class="lktheme${h ? "" : " none"}${h && worn === h ? " worn" : ""}">${ring(pct, `${pct}%`, `${esc(t.name)}: ${h} of ${total} cards collected`)}` +
      `<b class="lkthname">${esc(t.name)}</b><span class="lkpct">${h}/${total}${worn ? ` · wearing ${worn}` : ""}</span>${btn}</div>`;
  }).join("");

  const suits = `<div class="lkslots lksuits">${[0, 1, 2, 3].map((k) => `<button type="button" data-act="lkSuit" data-suit="${k}" aria-pressed="${s === k}" class="${k >= 2 ? "redsuit" : ""}">${SUIT_SYMS[k]} ${SUIT_NAMES[k]}</button>`).join("")}</div>`;
  // The 2 plays its animation for a moment after you pick one (--el resumes it across re-renders, as on the pile).
  const el = Date.now() - L.play2At, play = el < 3200;
  const slots = `<div class="lkranks${play ? " play2" : ""}"${play ? ` style="--el:${el}ms"` : ""}>${CARD_RANKS.map((r) => {
    const k = `${s}:${r}`, t = themeOf(L.cards[k]), name = t ? esc(t.name) : "Classic";
    return `<button type="button" class="lkrank r-${RANK_RARITY[r]}${r === L.rank ? " on" : ""}" data-act="lkRank" data-rank="${r}" aria-pressed="${r === L.rank}" aria-label="${RANK_WORD[r]} of ${SUIT_NAMES[s]}: ${name}">` +
      `${cardSvg(faceCard(k), { themes: L.cards })}<span class="lkname">${name}</span></button>`;
  }).join("")}</div>`;

  const rr = RANK_RARITY[L.rank], curT = themeOf(cur);
  const head = `<div class="lkpickhead"><b>${RANK_WORD[L.rank]} of ${SUIT_NAMES[s]}</b><span class="lkrar r-${rr}">${RARITY_NAME[rr]}</span></div>`;
  const plain = `<button type="button" class="lktile r-free${cur ? "" : " on"}" data-act="lkCard" data-item="" data-ck="${ck}" aria-pressed="${!cur}"><span class="lkic">${cardSvg(faceCard(ck), { themes: {} })}</span><span class="lkname">Classic</span></button>`;
  const opts = THEMES.map((t) => cardTile(cardId(t.key, ck), cur === t.key)).join("");
  const foot = curT ? `<p class="aside">${esc(curT.blurb ?? "")}${curT.blurb ? ". " : ""}Your cards wear it in your hand and on the pile, and everyone at the table sees it.</p>`
    : `<p class="aside">Tap a slot above, then pick its look. Locked cards come from card packs.</p>`;
  return `${empty}<h3 class="kick">Themes</h3><div class="lkthemes">${classic}${rows}</div><h3 class="kick">Your face cards</h3>${suits}${slots}${head}<div class="lkgrid lkpick">${plain}${opts}</div>${foot}`;
}

function cratesPane() {
  const c = L.data.crates, have = owned(), flash = L.flash;
  L.flash = null;
  const odds = (tier) => `<p class="lkodds">${RARITIES.map((r) => `<span class="r-${r}">${RARITY_NAME[r]}${tier === "pack" ? ` (${CARD_RANKS.filter((k) => RANK_RARITY[k] === r).join(" ")})` : ""} ${CRATES[tier].odds[r]}%</span>`).join("")}</p>`;
  const box = (tier, art, about) => {
    const n = c[tier] ?? 0, full = !canGive(tier, have);
    const btn = full ? `<p class="aside lkfull">You own everything it can hold.${n ? " Yours keep for when new ones arrive." : ""}</p>`
      : `<button type="button" class="btn" data-act="lkOpen" data-tier="${tier}"${n ? "" : " disabled"}>${!n ? "None yet" : tier === "pack" ? "Rip one open" : "Open"}</button>`;
    return `<div class="lkcrate t-${tier}${flash === tier ? " flash" : ""}"><div class="lkbox" aria-hidden="true">${art}</div><div><b>${CRATES[tier].name}</b> <span class="lkcount">×${n}</span>
<p class="aside">${about}</p>${odds(tier)}${btn}</div></div>`;
  };
  return box("win", crateArt("win"), "Win a match to earn one. Holds one avatar part or skin.") +
    box("pack", packArt(), `Finish second in a match to earn one. Holds ${PACK_SIZE} face cards; the 2s are the legendary pulls.`) +
    `<p class="aside">Nothing repeats: a crate or pack never gives something you already own. Every finished match at any table counts, bots included.</p>`;
}
const crateArt = (tier) => `<svg viewBox="0 0 64 56"><path d="M6 20h52v30a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4Z" fill="${tier === "win" ? "#c8902c" : "#8d939b"}" stroke="#2e2c33" stroke-width="2"/>
<path d="M4 12h56v10H4Z" fill="${tier === "win" ? "#e4ae39" : "#b9c0c8"}" stroke="#2e2c33" stroke-width="2"/><path d="M28 12h8v42h-8Z" fill="${tier === "win" ? "#8a5a2b" : "#5f656d"}" stroke="#2e2c33" stroke-width="2"/>
<rect x="27" y="24" width="10" height="8" rx="2" fill="#f2e7c9" stroke="#2e2c33" stroke-width="1.6"/></svg>`;

// A foil card pack (120×180). Crimped top and bottom; the dashed line near the top is where it rips (TEAR, in %).
const TEAR = 15.5;
const teeth = (y0, y1, from, to) => {
  let d = "";
  const step = from < to ? 6 : -6;
  for (let x = from; from < to ? x < to : x > to; x += step) d += `L${x + step / 2} ${y1}L${x + step} ${y0}`;
  return d;
};
const PACK_PATH = `M6 6${teeth(6, 0, 6, 114)}L114 174${teeth(174, 180, 114, 6)}Z`;
const fan = (rot, label) => `<g transform="rotate(${rot})"><rect x="-13" y="-40" width="26" height="38" rx="3" fill="#ece3d1" stroke="#2e2c33" stroke-width="1.4"/>${label}</g>`;
let gid = 0;
function packArt() {
  const g = `pk${++gid}`;
  return `<svg class="pkart" viewBox="0 0 120 180"><defs>
<linearGradient id="${g}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1c46a"/><stop offset=".38" stop-color="#c8643a"/><stop offset=".7" stop-color="#8a3a5c"/><stop offset="1" stop-color="#4b2f6e"/></linearGradient>
<linearGradient id="${g}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="${g}c"><path d="${PACK_PATH}"/></clipPath></defs>
<path d="${PACK_PATH}" fill="url(#${g}f)"/>
<g clip-path="url(#${g}c)"><rect x="0" y="0" width="120" height="13" fill="#2e2c33" opacity=".22"/><rect x="0" y="167" width="120" height="13" fill="#2e2c33" opacity=".22"/>
<path d="M0 ${(TEAR * 1.8).toFixed(1)}H120" stroke="#f6eddc" stroke-width="1.3" stroke-dasharray="3 2.5" opacity=".85"/>
<g transform="translate(60 104)" stroke-linejoin="round">${fan(-18, "")}${fan(18, "")}${fan(0, `<text x="0" y="-15" text-anchor="middle" font-family="Big Shoulders Display, Impact, sans-serif" font-weight="900" font-size="20" fill="#a63a30">2</text><text x="0" y="-5" text-anchor="middle" font-size="9" fill="#a63a30">♥</text>`)}</g>
<text x="60" y="128" text-anchor="middle" font-family="Big Shoulders Display, Impact, sans-serif" font-weight="900" font-size="19" letter-spacing="1.5" fill="#f6eddc">STACKER</text>
<text x="60" y="142" text-anchor="middle" font-family="Big Shoulders Display, Impact, sans-serif" font-weight="800" font-size="9" letter-spacing="2.4" fill="#f6eddc" opacity=".85">CARD PACK · ${PACK_SIZE}</text>
<path class="pkshine" d="M-40 190L40 -10H66L-14 190Z" fill="url(#${g}s)"/></g>
<path d="${PACK_PATH}" fill="none" stroke="#2e2c33" stroke-width="2"/></svg>`;
}

// ---------- state ----------
export function lockerOpen(send) {
  L.send = send;
  send({ type: "locker" });
}
export function onLocker(m) {
  const first = L.data === undefined;
  L.data = m;
  if (first || !L.draft) L.draft = { ...m.look };
  // The server's cards, unless a change of yours is still waiting to be sent.
  if (first || !L.cards || !L.pending) L.cards = cleanCards(m.cards, new Set(m.owned));
  setCardThemes(L.cards);
  pref.set("cardThemes", JSON.stringify(L.cards));
  if (m.opened) (m.opened.tier === "pack" ? packResult : crateResult)(m.opened);
}
// Every change saves after a short pause (the server drops anything you don't own).
function save() {
  clearTimeout(L.saveTimer);
  L.pending = true;
  L.saveTimer = setTimeout(() => { L.pending = false; L.send({ type: "setLook", look: L.draft, cards: L.cards }); }, 350);
}
function setCards(next) {
  L.cards = next;
  setCardThemes(L.cards);
  save();
}
// "Use all" for a theme: every card of it you own goes on, any suit. When they all already are, it takes them off.
// theme "": every card back to classic.
function useAll(theme) {
  const have = owned(), next = { ...L.cards };
  if (!theme) for (const k of CARD_KEYS) next[k] = null;
  else {
    const mine = CARD_KEYS.filter((k) => have.has(cardId(theme, k)));
    const on = mine.length && mine.every((k) => next[k] === theme);
    for (const k of mine) next[k] = on ? null : theme;
    if (!on && mine.some((k) => k.endsWith(":2"))) L.play2At = Date.now();
  }
  setCards(next);
}
// Returns true when it handled the click (the caller re-renders).
export function onLockerClick(act, el) {
  if (!act?.startsWith("lk") || !L.data || !el) return false;
  const have = owned();
  const item = el.dataset.item, it = ITEMS.get(item);
  if (it && !owns(have, item)) { L.tab = "crates"; L.flash = it.kind === "card" ? "pack" : "win"; return true; } // a locked tile: off to where it comes from
  if (act === "lkTab") { if (TABS.some(([k]) => k === el.dataset.tab)) L.tab = el.dataset.tab; L.flash = el.dataset.flash ?? null; }
  else if (act === "lkSlot") L.slot = el.dataset.slot;
  else if (act === "lkSuit") L.suit = +el.dataset.suit || 0;
  else if (act === "lkRank") {
    const r = CARD_RANKS.includes(el.dataset.rank) ? el.dataset.rank : "J";
    if (r === "2" && L.rank === "2") L.play2At = Date.now(); // tap the chosen 2 again: replay it
    L.rank = r;
  } else if (act === "lkPick") {
    const custom = !["hat", "glasses"].includes(it.slot);
    L.draft = cleanLook({ ...L.draft, ...(custom ? { base: "custom" } : {}), [it.slot]: it.key }, have);
    save();
  } else if (act === "lkBase") { L.draft = cleanLook({ ...L.draft, base: it.key }, have); save(); }
  else if (act === "lkCard") {
    const ck = it ? it.ck : el.dataset.ck;
    if (!CARD_KEYS.includes(ck)) return false;
    if (it?.rank === "2") L.play2At = Date.now();
    setCards({ ...L.cards, [ck]: it ? it.theme : null });
  } else if (act === "lkUseAll") useAll(el.dataset.theme ?? "");
  else if (act === "lkOpen") {
    const t = el.dataset.tier;
    if (L.data.crates[t] > 0 && canGive(t, have)) (t === "pack" ? startPack : spin)(t);
    return false;
  } else return false;
  return true;
}
// Put on something just unlocked, and show it in its tab.
function equip(ids) {
  const list = (Array.isArray(ids) ? ids : [ids]).map((id) => ITEMS.get(id)).filter(Boolean);
  if (!list.length) return;
  const cards = list.filter((it) => it.kind === "card");
  if (cards.length) {
    const next = { ...L.cards };
    for (const it of cards) next[it.ck] = it.theme;
    const top = cards.at(-1);
    L.suit = top.suit; L.rank = top.rank; L.tab = "cards";
    if (cards.some((it) => it.rank === "2")) L.play2At = Date.now();
    L.cards = next;
    setCardThemes(L.cards);
  }
  for (const it of list.filter((x) => x.kind !== "card")) {
    if (it.kind === "base") { L.draft = { ...L.draft, base: it.key }; L.tab = "skins"; }
    else { L.draft = { ...L.draft, ...(["hat", "glasses"].includes(it.slot) ? {} : { base: "custom" }), [it.slot]: it.key }; L.tab = "build"; L.slot = it.slot; }
  }
  L.draft = cleanLook(L.draft, owned());
  save();
  dispatchEvent(new Event("lockerchange")); // app.js re-renders
}

// ---------- winner's crate opening ----------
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
      if (a === "cvAgain") { const t = view.dataset.tier; view.hidden = true; if (L.data.crates[t] > 0 && canGive(t, owned())) spin(t); }
    });
  }
  return view;
}
function spin(tier) {
  const v = overlay();
  v.hidden = false;
  v.dataset.tier = tier;
  v.innerHTML = `<div class="cvbox"><h2>${CRATES[tier].name}</h2><div class="cvreel"><div class="cvstrip"></div><i class="cvline"></i></div><p class="aside cvsub">Opening…</p></div>`;
  L.send({ type: "openCrate", tier });
}
function crateResult({ tier, items }) {
  const v = overlay();
  if (v.hidden || v.dataset.tier !== tier) return;
  const item = Array.isArray(items) ? items.find((id) => ITEMS.has(id)) : null;
  if (!item) {
    v.querySelector(".cvsub").textContent = "You already own every avatar item. Your crate keeps for when new ones arrive.";
    v.querySelector(".cvbox").insertAdjacentHTML("beforeend", `<div class="actions"><button type="button" class="btn" data-act="cvClose">Close</button></div>`);
    return;
  }
  const items2 = reelItems(tier, WIN_AT + 6);
  items2[WIN_AT] = item;
  const strip = v.querySelector(".cvstrip");
  strip.innerHTML = items2.map((id) => { const it = ITEMS.get(id); return `<div class="cvtile r-${it.rarity}"><span class="lkic">${itemIcon(id)}</span><span class="lkname">${esc(it.name)}</span></div>`; }).join("");
  const reel = v.querySelector(".cvreel"), mid = reel.clientWidth / 2;
  const jitter = (Math.random() - 0.5) * (TILE * 0.6);
  const end = -(WIN_AT * TILE + TILE / 2 - mid + jitter);
  strip.style.transform = "translateX(0)";
  void strip.offsetWidth;
  strip.style.transition = reduce() ? "none" : "transform 6s cubic-bezier(.08,.62,.14,1)";
  strip.style.transform = `translateX(${end}px)`;
  v.querySelector(".cvsub").textContent = "";
  const done = () => {
    const it = ITEMS.get(item);
    strip.children[WIN_AT].classList.add("won");
    v.dataset.item = item;
    const more = L.data.crates[tier] > 0 && canGive(tier, owned());
    v.querySelector(".cvbox").insertAdjacentHTML("beforeend", `<div class="cvwon r-${it.rarity}"><span class="kick">${RARITY_NAME[it.rarity]}</span><b>${esc(it.name)}</b></div>
<div class="actions"><button type="button" class="btn" data-act="cvEquip">Wear it</button>${more ? `<button type="button" class="btn ghost" data-act="cvAgain">Open another</button>` : ""}<button type="button" class="btn ghost" data-act="cvClose">Close</button></div>`);
  };
  if (reduce()) done();
  else strip.addEventListener("transitionend", done, { once: true });
}

// ---------- card pack opening ----------
// A foil pack: swipe (or tap) across its top and the strip rips off. Only then is the pack opened on the server, so
// closing before ripping keeps it. The cards slide out face down, the pack falls away, and they flip one at a time,
// rarest last, each with its rarity's glow (an epic or legendary shakes first; a legendary 2 bursts).
const MS = { tear: 420, rise: 560, spread: 520, flip: 720, tease: 520, legend: 1000, wait: 8000 };
const zig = Array.from({ length: 13 }, (_, i) => `${((i / 12) * 100).toFixed(2)}% ${(TEAR + (i % 2 ? 1.5 : -1.5)).toFixed(1)}%`);
const CLIP_TOP = `polygon(0 0, 100% 0, ${[...zig].reverse().join(", ")})`;
const CLIP_BODY = `polygon(${zig.join(", ")}, 100% 100%, 0 100%)`;
const SPARKS = Array.from({ length: 14 }, (_, i) => `<i style="--a:${Math.round((i / 14) * 360 + (i % 3) * 7)}deg;--d:${(0.75 + (i % 4) * 0.12).toFixed(2)}"></i>`).join("");
let pview = null, P = { run: 0, timers: [] };
function packOverlay() {
  if (!pview) {
    pview = Object.assign(document.createElement("div"), { id: "packview", className: "crateview packview", hidden: true });
    pview.setAttribute("role", "dialog");
    pview.setAttribute("aria-modal", "true");
    pview.setAttribute("aria-label", CRATES.pack.name);
    document.body.append(pview);
    pview.addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]"), a = el?.dataset.act;
      if (a === "pkClose") closePack();
      else if (a === "pkRip") { if (!P.dragged) autoRip(); P.dragged = false; }
      else if (a === "pkFlip") flip(+el.dataset.i);
      else if (a === "pkUse") { const ids = P.order ?? []; closePack(); equip(ids); }
      else if (a === "pkAgain") { if (L.data.crates.pack > 0 && canGive("pack", owned())) startPack(); }
    });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !pview.hidden) closePack(); });
  }
  return pview;
}
const stopTimers = () => { for (const t of P.timers) clearTimeout(t); P.timers = []; };
// A timer that only fires for the pack it was set for.
const later = (fn, ms) => { const run = P.run; P.timers.push(setTimeout(() => { if (P.run === run && pview && !pview.hidden) fn(); }, ms)); };
function closePack() {
  stopTimers();
  P.run++;
  if (pview) { pview.hidden = true; pview.innerHTML = ""; pview.classList.remove("boom"); }
  dispatchEvent(new Event("lockerchange"));
}
function startPack() {
  const v = packOverlay();
  stopTimers();
  P = { run: P.run + 1, timers: [], torn: false, items: null, order: null, shown: false, ended: false, dragged: false, p: 0 };
  v.classList.remove("boom");
  v.hidden = false;
  v.innerHTML = `<div class="cvbox pkbox"><button type="button" class="pkx" data-act="pkClose" aria-label="Close">×</button>
<h2>${CRATES.pack.name}</h2><p class="aside pksub">Swipe across the top to rip it open, or tap it.</p>
<div class="pkstage"><div class="pkcards"></div><div class="pkpack"><div class="pkbody" style="clip-path:${CLIP_BODY}">${packArt()}</div>` +
    `<div class="pktop" style="clip-path:${CLIP_TOP}">${packArt()}</div><i class="pkline"></i><span class="pkswipe" aria-hidden="true"></span>` +
    `<button type="button" class="pkgrab" data-act="pkRip" aria-label="Rip the pack open"></button></div></div><div class="pkend"></div></div>`;
  const grab = v.querySelector(".pkgrab"), stage = v.querySelector(".pkstage");
  const setP = (p) => { P.p = p; stage.style.setProperty("--p", p.toFixed(3)); };
  grab.addEventListener("pointerdown", (e) => {
    if (P.torn) return;
    grab.setPointerCapture?.(e.pointerId);
    const x0 = e.clientX, w = grab.clientWidth || 200, drag = new AbortController();
    stage.classList.add("dragging");
    // Every listener of this drag goes when it ends, so an old drag never touches the next one.
    const up = () => {
      drag.abort();
      stage.classList.remove("dragging");
      if (!P.torn && P.dragged) (P.p > 0.5 ? rip() : setP(0));
    };
    grab.addEventListener("pointermove", (ev) => {
      const dx = Math.abs(ev.clientX - x0);
      if (dx > 6) P.dragged = true;
      setP(Math.min(1, dx / (w * 0.7)));
      if (P.p >= 1) { up(); rip(); }
    }, { signal: drag.signal });
    grab.addEventListener("pointerup", up, { signal: drag.signal });
    grab.addEventListener("pointercancel", up, { signal: drag.signal });
  });
  grab.focus({ preventScroll: true });
}
// A tap (or Enter): the rip runs across by itself.
function autoRip() {
  if (P.torn || !pview) return;
  const stage = pview.querySelector(".pkstage");
  if (reduce()) return rip();
  const t0 = performance.now(), p0 = P.p, run = P.run;
  const step = (t) => {
    if (P.run !== run || P.torn) return;
    const k = Math.min(1, (t - t0) / 240);
    P.p = p0 + (1 - p0) * k;
    stage.style.setProperty("--p", P.p.toFixed(3));
    if (k < 1) requestAnimationFrame(step);
    else rip();
  };
  requestAnimationFrame(step);
}
function rip() {
  if (P.torn || !pview) return;
  P.torn = true;
  P.tornAt = performance.now();
  const stage = pview.querySelector(".pkstage");
  stage.style.setProperty("--p", 1);
  stage.classList.add("torn");
  pview.querySelector(".pksub").textContent = "";
  pview.querySelector(".pkgrab").disabled = true;
  if (!(L.data?.crates.pack > 0)) return endPack("You have no card packs left to open.");
  L.send({ type: "openCrate", tier: "pack" });
  later(go, reduce() ? 0 : MS.tear);
  later(() => { if (!P.items) endPack("No answer from the server. If the pack opened, its cards are already in your Locker."); }, MS.wait);
}
function packResult({ items }) {
  if (!pview || pview.hidden || !P.torn || P.items) return;
  P.items = Array.isArray(items) ? items.filter((id) => ITEMS.get(id)?.kind === "card") : [];
  go();
}
function go() {
  if (!P.items || P.shown || !pview) return;
  if (!reduce() && performance.now() - P.tornAt < MS.tear - 20) return; // the tear's own timer calls again
  P.shown = true;
  if (!P.items.length) return endPack("You already own every card there is! Your pack keeps for when new themes arrive.");
  const rank = (id) => RARITIES.indexOf(ITEMS.get(id).rarity);
  const order = (P.order = [...P.items].sort((a, b) => rank(a) - rank(b)));
  const n = order.length, box = pview.querySelector(".pkcards"), stage = pview.querySelector(".pkstage");
  // Bursts first, so their rays sit behind every card.
  box.innerHTML = order.map((id, i) => {
    const r = ITEMS.get(id).rarity;
    return r === "epic" || r === "legendary" ? `<span class="pkburst r-${r}" data-b="${i}" style="--x:${i - (n - 1) / 2}"></span><span class="pksparks r-${r}" data-b="${i}" style="--x:${i - (n - 1) / 2}">${SPARKS}</span>` : "";
  }).join("") + order.map((id, i) => {
    const it = ITEMS.get(id), t = themeOf(it.theme), custom = t?.cards?.[it.ck];
    return `<div class="pkcard r-${it.rarity}" style="--i:${i};--x:${i - (n - 1) / 2}" data-act="pkFlip" data-i="${i}">` +
      `<div class="pkwob"><div class="pkinner"><div class="pkface pkback">${cardBackSvg()}</div><div class="pkface pkfront">${itemIcon(id)}</div></div></div>` +
      `<div class="pklabel"><span class="kick">${RARITY_NAME[it.rarity]}</span><b>${esc(custom ?? t?.name ?? it.name)}</b><small>${it.rank}${SUIT_SYMS[it.suit]}${t?.suits ? ` · ${esc(themeSuitName(t, it.suit))}` : ""}</small></div></div>`;
  }).join("");
  if (reduce()) {
    stage.classList.add("rise", "spread");
    order.forEach((_, i) => flip(i));
    return endPack();
  }
  void box.offsetWidth; // the cards' starting place, before they move
  later(() => stage.classList.add("rise"), 30);
  later(() => stage.classList.add("spread"), 30 + MS.rise);
  let t = 30 + MS.rise + MS.spread;
  order.forEach((id, i) => {
    const r = ITEMS.get(id).rarity;
    if (r === "epic" || r === "legendary") { later(() => tease(i), t); t += r === "legendary" ? MS.tease + 380 : MS.tease; }
    later(() => flip(i), t);
    t += r === "legendary" ? MS.legend : MS.flip;
  });
  later(() => endPack(), t);
}
function tease(i) {
  const c = pview?.querySelector(`.pkcard[data-i="${i}"]`);
  if (c && !c.classList.contains("flip")) c.classList.add("tease");
}
function flip(i) {
  if (!P.shown || !pview) return;
  const c = pview.querySelector(`.pkcard[data-i="${i}"]`);
  if (!c || c.classList.contains("flip")) return;
  c.classList.remove("tease");
  c.classList.add("flip");
  c.removeAttribute("data-act");
  for (const b of pview.querySelectorAll(`[data-b="${i}"]`)) b.classList.add("on");
  if (c.classList.contains("r-legendary") && !reduce()) {
    pview.classList.remove("boom");
    void pview.offsetWidth;
    pview.classList.add("boom");
  }
  if (P.order && pview.querySelectorAll(".pkcard.flip").length === P.order.length) later(() => endPack(), reduce() ? 0 : 650);
}
function endPack(msg) {
  if (P.ended || !pview) return;
  P.ended = true;
  stopTimers();
  if (P.order) P.order.forEach((_, i) => flip(i));
  const left = L.data?.crates.pack ?? 0, more = left > 0 && canGive("pack", owned());
  const use = P.order?.length ? `<button type="button" class="btn" data-act="pkUse">${P.order.length > 1 ? "Use these" : "Use it"}</button>` : "";
  pview.querySelector(".pkend").innerHTML = (msg ? `<p class="pkmsg">${esc(msg)}</p>` : "") +
    `<div class="actions">${use}${more ? `<button type="button" class="btn ghost" data-act="pkAgain">Open another (${left})</button>` : ""}<button type="button" class="btn ghost" data-act="pkClose">Close</button></div>`;
  pview.querySelector(".pkend .btn")?.focus({ preventScroll: true });
}

// A note after a match: the crate or card pack you just earned, with a link to open it.
export function crateNote(tier) {
  if (!isTier(tier)) return;
  let n = document.getElementById("cratenote");
  if (!n) { n = Object.assign(document.createElement("a"), { id: "cratenote", className: "cratenote", href: "#locker" }); document.body.append(n); n.addEventListener("click", () => { L.tab = "crates"; L.flash = n.dataset.tier; n.hidden = true; }); }
  n.dataset.tier = tier;
  n.innerHTML = `<span class="lkbox${tier === "pack" ? " pk" : ""}" aria-hidden="true">${tier === "pack" ? packArt() : crateArt(tier)}</span><span><b>${CRATES[tier].name}!</b> ${tier === "pack" ? "Tap to rip it open in your Locker." : "Tap to open it in your Locker."}</span>`;
  n.hidden = false;
  clearTimeout(n._t);
  n._t = setTimeout(() => (n.hidden = true), 9000);
}
export const lockerLook = () => L.data?.look ?? DEFAULT_LOOK;
