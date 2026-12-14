// Locker (#locker): build your avatar from parts, pick a premade skin, collect face cards and wear a theme per suit,
// a background and picture emotes, open crates and card packs, craft face cards, and the season pass. The server holds
// what you own and what you wear (server/locker.js); this module keeps the screen's own state and draws it. app.js
// routes #locker here: lockerHtml() for the screen, onLockerClick() for its buttons, onLocker() for each "locker"
// message. Four overlays live outside the screen so its re-renders leave them be: the crate opening (#crateview),
// ripping a card pack (#packview), the look popup opened from a lobby (#lookview) and the season pass (#passview).
import { avatarSvg } from "./avatars.js";
import { cardBackSvg, cardSvg, hasArt, setCardThemes } from "./cards-svg.js";
import { BACKGROUNDS, CARD_LOOT, CARD_RANKS, CRAFT_COST, CRATES, CUSTOM_START, DEFAULT_LOOK, EMOTES, ITEMS, LOOT, PACK_SIZE, RANK_RARITY, RANK_WORD, RARITIES, RARITY_NAME, SLOTS, SLOT_NAME,
  SUIT_NAMES, SUIT_SYMS, THEMES, XP, bases, canGive, cardId, cleanCards, cleanLook, hatAllowed, isTier, owns, partsOf, passFor, reelItems, seasonEndAfter, suitCards, suitComplete, themeOf,
  themeProgress, themeSuitName, tierOf } from "./cosmetics.js";
import { crateArt, crateOpenArt } from "./crate-art.js";
import { CUSTOM } from "./emote.js";
import { serverOrigin } from "./net.js";
import { setDeckView } from "./render.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pref = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// data: the last "locker" message (undefined until it comes). draft / cards / bg: the look, face cards and background
// being edited; they save as you go (pending: a save is waiting to be sent). suit: the Cards tab's chosen suit.
const L = { data: undefined, tab: "build", slot: "skin", suit: 0, draft: null, cards: null, bg: null, saveTimer: 0, pending: false, flash: null, play2At: 0, send: () => {}, pid: "" };
const owned = () => new Set(L.data?.owned ?? []);

// Face cards and the deck-view setting apply as soon as we know them: from the last visit at once, then from the server.
try { const c = JSON.parse(pref.get("cardThemes")); if (c) setCardThemes(c); } catch { /* none saved */ }
setDeckView(pref.get("deckView") === "1");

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
  if (it.kind === "card") return cardSvg(faceCard(it.ck), { themes: { [it.suit]: it.theme } });
  if (it.kind === "base") return avatarSvg(it.key === "custom" ? { ...CUSTOM_START, base: "custom" } : it.key);
  if (it.kind === "bg") return `<span class="lkscene sc-${it.key}" aria-hidden="true"></span>`;
  if (it.kind === "emote") return CUSTOM[it.key] ? `<img class="lkemote" src="${CUSTOM[it.key]}" alt="">` : `<span class="lkphrase">${esc(it.key)}</span>`;
  const look = { ...MANNEQUIN, [it.slot]: it.key, ...(it.slot === "hairColor" ? { hair: "short" } : {}), ...(it.slot === "skin" ? { eyes: "none", mouth: "none" } : {}) };
  return avatarSvg(look).replace('viewBox="0 0 64 64"', `viewBox="${CROP[it.slot]}"`);
}
const tile = (id, { on = false, act = "lkPick", label = true } = {}) => {
  const it = ITEMS.get(id), have = owns(owned(), id);
  return `<button type="button" class="lktile r-${it.rarity}${on ? " on" : ""}${have ? "" : " locked"}" data-act="${act}" data-item="${esc(id)}" aria-pressed="${on}" title="${esc(it.name)}${have ? "" : ` (${RARITY_NAME[it.rarity]}, ${it.exclusive ? "season pass" : "from crates"})`}">` +
    `<span class="lkic">${itemIcon(id)}</span>${label ? `<span class="lkname">${esc(it.name)}</span>` : ""}${have ? "" : `<span class="lklock" aria-hidden="true">🔒</span>`}</button>`;
};
// One face card of a theme, in the Cards tab: yours, or locked with what it takes (a pack, or fragments to craft it).
const cardTile = (id) => {
  const it = ITEMS.get(id), t = themeOf(it.theme), have = owned().has(id), cost = CRAFT_COST[it.rarity], craft = !have && L.data.frags >= cost;
  const own = t.cards?.[it.ck];
  return `<button type="button" class="lktile r-${it.rarity}${have ? "" : " locked"}" data-act="${have ? "lkNone" : craft ? "lkCraft" : "lkPick"}" data-item="${esc(id)}" title="${esc(it.name)}${have ? "" : ` (${RARITY_NAME[it.rarity]}, from card packs${craft ? `, or craft it for ${cost} fragments` : ""})`}">` +
    `<span class="lkic">${itemIcon(id)}</span><span class="lkname">${esc(own ?? `${RANK_WORD[it.rank]}`)}</span>` +
    (have ? "" : `<span class="lklock" aria-hidden="true">🔒</span><span class="lkrar">${craft ? `Craft · ${cost}` : RARITY_NAME[it.rarity]}</span>`) +
    (hasArt(it.theme, faceCard(it.ck)) ? "" : `<span class="lksoon">Art soon</span>`) + `</button>`;
};

// ---------- the screen ----------
const TABS = [["build", "Build"], ["skins", "Skins"], ["cards", "Cards"], ["scenes", "Scenes"], ["emotes", "Emotes"], ["crates", "Crates"]];
const unopened = () => Object.values(L.data?.crates ?? {}).reduce((a, b) => a + (b || 0), 0);
// popup: the lobby's look popup (no page links, no crates: those wait for the Locker).
export function lockerHtml(popup = false) {
  if (L.data === undefined) return `<div class="narrow"><section class="panel"><h2>Locker</h2><p class="aside">Loading…</p></section></div>`;
  const look = L.draft, n = unopened();
  const tabs = TABS.filter(([k]) => !popup || k !== "crates");
  if (popup && L.tab === "crates") L.tab = "build";
  const bar = `<div class="lktabs" role="tablist">${tabs.map(([k, name]) => `<button type="button" role="tab" data-act="lkTab" data-tab="${k}" aria-selected="${L.tab === k}">${name}${k === "crates" && n ? ` <b class="lkbadge">${n}</b>` : ""}</button>`).join("")}</div>`;
  const body = { build: buildPane, skins: skinsPane, cards: cardsPane, scenes: scenesPane, emotes: emotesPane, crates: cratesPane }[L.tab]?.() ?? "";
  const have = L.data.owned.filter((id) => ITEMS.has(id)).length, all = LOOT.length;
  const links = popup ? `<button type="button" class="btn" data-act="lkPopClose">Done</button>`
    : `<button type="button" class="btn" data-act="passPop">Season pass</button><a class="btn ghost" href="#profile">Profile</a><a class="btn ghost" href="#">Home</a>`;
  return `<div class="locker${popup ? " pop" : ""}"><section class="panel lkmain">${popup ? "" : nudgeHtml()}<div class="lkhead"><div class="lkstage">${avatarSvg(look, "lkbig")}</div>
<div class="lkmeta"><h2>${popup ? "Your look" : "Locker"}</h2><p class="aside">${have} of ${all} unlocks · ${L.data.frags} fragments · ${L.data.picked ? "everyone at your table sees this look" : "pick anything to start wearing it"}</p>
<div class="actions start">${links}</div></div></div>
${bar}<div class="lkpane">${body}</div></section></div>`;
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

// Cards: each theme's progress with "Use all"; then one suit at a time: the face cards it wears now, and every theme's
// five cards for it. A suit can wear a theme once you hold all five; a missing card comes from packs or is crafted.
function cardsPane() {
  const have = owned(), s = L.suit, cur = L.cards[s];
  const mineAll = CARD_LOOT.filter((it) => have.has(it.id)).length, packs = L.data.crates.pack ?? 0;
  const empty = mineAll ? "" : `<div class="lkempty"><p><b>No themed cards yet.</b> ${packs ? `You have ${packs} card pack${packs > 1 ? "s" : ""} waiting.` : `Finish second in a match to earn a card pack, then rip it open for ${PACK_SIZE} face cards.`}</p>` +
    (packs ? `<button type="button" class="btn" data-act="lkTab" data-tab="crates" data-flash="pack">Open a pack</button>` : "") + `</div>`;

  // Each theme is a tile: a ring for how much of it you own, its name and count, and its button underneath.
  const ring = (pct, inner, label) => `<span class="lkring" role="img" aria-label="${label}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="lkrt" cx="18" cy="18" r="15.9155"/>` +
    (pct ? `<circle class="lkrv" cx="18" cy="18" r="15.9155" stroke-dasharray="${pct} 100"/>` : "") + `</svg><b>${inner}</b></span>`;
  const allClassic = [0, 1, 2, 3].every((k) => !L.cards[k]);
  const classic = `<div class="lktheme classic${allClassic ? " worn" : ""}">${ring(100, "Free", "Classic: free, always yours")}<b class="lkthname">Classic</b><span class="lkpct">The plain faces</span>` +
    (allClassic ? `<span class="lkinuse">✓ In use</span>` : `<button type="button" class="btn chipbtn ghost" data-act="lkUseAll" data-theme="" title="Every suit back to the plain face">Use all</button>`) + `</div>`;
  const rows = THEMES.map((t) => {
    const { have: h, total } = themeProgress(have, t.key), pct = Math.round((h / total) * 100);
    const full = [0, 1, 2, 3].filter((k) => suitComplete(have, t.key, k)), worn = [0, 1, 2, 3].filter((k) => L.cards[k] === t.key).length;
    const btn = !full.length ? `<button type="button" class="btn chipbtn ghost" data-act="lkTab" data-tab="crates" data-flash="pack" title="Collect all five of a suit to wear it">Get packs</button>`
      : worn === full.length ? `<button type="button" class="btn chipbtn ghost" data-act="lkUseAll" data-theme="${esc(t.key)}" title="Back to the plain face on these suits">Take off</button>`
      : `<button type="button" class="btn chipbtn" data-act="lkUseAll" data-theme="${esc(t.key)}" title="Wear ${esc(t.name)} on every suit you have all five of">Use all</button>`;
    return `<div class="lktheme${h ? "" : " none"}${full.length && worn === full.length ? " worn" : ""}">${ring(pct, `${pct}%`, `${esc(t.name)}: ${h} of ${total} cards collected`)}` +
      `<b class="lkthname">${esc(t.name)}</b><span class="lkpct">${h}/${total}${full.length ? ` · ${full.length} suit${full.length > 1 ? "s" : ""} ready` : ""}${worn ? ` · wearing ${worn}` : ""}</span>${btn}</div>`;
  }).join("");

  const suits = `<div class="lkslots lksuits">${[0, 1, 2, 3].map((k) => `<button type="button" data-act="lkSuit" data-suit="${k}" aria-pressed="${s === k}" class="${k >= 2 ? "redsuit" : ""}">${SUIT_SYMS[k]} ${SUIT_NAMES[k]}${L.cards[k] ? " ✓" : ""}</button>`).join("")}</div>`;
  // The suit as you wear it now. Its 2 plays its animation for a moment after you put a theme on (--el resumes it
  // across re-renders, as on the pile).
  const el = Date.now() - L.play2At, play = el < 3200;
  const now = `<div class="lkranks${play ? " play2" : ""}"${play ? ` style="--el:${el}ms"` : ""}>${CARD_RANKS.map((r) =>
    `<span class="lkrank r-${RANK_RARITY[r]}" aria-label="${RANK_WORD[r]} of ${SUIT_NAMES[s]}">${cardSvg(faceCard(`${s}:${r}`), { themes: L.cards })}<span class="lkname">${RANK_WORD[r]}</span></span>`).join("")}</div>`;

  const wear = (key, label, on, ready) => on ? `<span class="lkinuse">✓ Wearing</span>`
    : `<button type="button" class="btn chipbtn${ready ? "" : " ghost"}" data-act="lkWear" data-theme="${esc(key)}" data-suit="${s}"${ready ? "" : " disabled"} title="${ready ? `Wear ${esc(label)} on ${SUIT_NAMES[s]}` : "Collect all five first"}">${ready ? "Wear" : "Need all 5"}</button>`;
  const opts = `<div class="lksuitrow classic"><div class="lksuithead"><b>Classic</b>${wear("", "Classic", !cur, true)}</div></div>` + THEMES.map((t) => {
    const ids = suitCards(t.key, s), h = ids.filter((id) => have.has(id)).length;
    return `<div class="lksuitrow"><div class="lksuithead"><b>${esc(t.name)}</b><span class="aside">${esc(themeSuitName(t, s))} · ${h}/5</span>${wear(t.key, t.name, cur === t.key, h === 5)}</div>` +
      `<div class="lkgrid lkpick">${ids.map(cardTile).join("")}</div></div>`;
  }).join("");
  const curT = themeOf(cur);
  const foot = curT ? `<p class="aside">${esc(curT.blurb ?? "")}${curT.blurb ? ". " : ""}Your ${SUIT_NAMES[s].toLowerCase()} wear it in your hand and on the pile, and everyone at the table sees it.</p>`
    : `<p class="aside">Collect all five of a theme's ${SUIT_NAMES[s].toLowerCase()} to wear it on that suit. Cards come from card packs; fragments craft a missing one.</p>`;
  const view = `<label class="lkcheck"><input type="checkbox" data-act="lkDeckView"${pref.get("deckView") === "1" ? " checked" : ""}> Show every card in my deck (other players' plays too, on this device only)</label>`;
  return `${empty}<h3 class="kick">Themes</h3><div class="lkthemes">${classic}${rows}</div><h3 class="kick">Your face cards</h3>${suits}${now}${opts}${foot}${view}`;
}
// Backgrounds: yours shows on your own screens; at a table, everyone sees the host's.
function scenesPane() {
  return `<p class="aside">Your scene. At a table everyone sees the host's, so host a table to show yours off.</p><div class="lkgrid">${BACKGROUNDS.map(([k]) => tile(`bg:${k}`, { on: L.bg === k, act: "lkBg" })).join("")}</div>`;
}
function emotesPane() {
  return `<p class="aside">Phrases and pictures you can send at a table, next to any emoji or typed message. Locked ones come from crates.</p><div class="lkgrid">${EMOTES.map(([k]) => tile(`emote:${k}`, { act: "lkNone" })).join("")}</div>`;
}

function cratesPane() {
  const c = L.data.crates, have = owned(), flash = L.flash;
  L.flash = null;
  const how = { common: "Win a match to earn one.", rare: "From the season pass.", epic: "From the season pass.", legendary: "From the season pass.",
    pack: `Finish second in a match to earn one. Holds ${PACK_SIZE} face cards; the 2s are the legendary pulls.` };
  const odds = (tier) => `<p class="lkodds">${RARITIES.map((r) => `<span class="r-${r}">${RARITY_NAME[r]}${tier === "pack" ? ` (${CARD_RANKS.filter((k) => RANK_RARITY[k] === r).join(" ")})` : ""} ${CRATES[tier].odds[r]}%</span>`).join("")}</p>`;
  const box = (tier) => {
    const n = c[tier] ?? 0, full = !canGive(tier, have), pack = tier === "pack", can = n > 0 && !full;
    const art = pack ? packArt() : crateArt(tier);
    const btn = full ? `<p class="aside lkfull">You own everything it can hold.${n ? " Yours keep for when new ones arrive." : ""}</p>`
      : `<button type="button" class="btn" data-act="lkOpen" data-tier="${tier}"${n ? "" : " disabled"}>${!n ? "None yet" : pack ? "Rip one open" : "Open"}</button>`;
    return `<div class="lkcrate t-${tier}${flash === tier ? " flash" : ""}"><button type="button" class="lkbox" data-act="lkOpen" data-tier="${tier}" aria-label="Open a ${CRATES[tier].name}"${can ? "" : " disabled"}>${art}</button><div><b>${CRATES[tier].name}</b> <span class="lkcount">×${n}</span>
<p class="aside">${how[tier]}</p>${odds(tier)}${btn}</div></div>`;
  };
  return Object.keys(CRATES).filter((t) => t === "common" || t === "pack" || c[t] > 0).map(box).join("") +
    `<p class="aside">Nothing repeats: a crate or pack never gives something you already own. Every finished match at any table counts, bots included.</p>`;
}
// Until you tick "I saved it", the Locker reminds you that your player code is the only way back to it.
function nudgeHtml() {
  if (pref.get("codeSaved") === "1" || (!L.data.owned.length && !L.data.pass.xp)) return "";
  return `<div class="lknudge"><p><b>Save your player code.</b> There are no accounts: if this browser forgets you, your Locker is gone. Copy the link and open it on your other device, or keep it somewhere safe.</p>
<div class="linkrow"><input id="lklink" class="link" readonly value="${esc(`${serverOrigin()}/#code=${L.pid}`)}" aria-label="Link that moves your player to another device" onfocus="this.select()"><button type="button" class="btn ghost" data-act="copy" data-src="lklink">Copy</button><button type="button" class="btn ghost" data-act="lkSaved">I saved it</button></div></div>`;
}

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
export function lockerOpen(send, pid) {
  // Another player code adopted on this device: start over from what the server says that player has.
  if (L.pid && pid !== L.pid) { L.data = undefined; L.draft = null; }
  L.send = send;
  L.pid = pid;
  send({ type: "locker" });
}
export function onLocker(m) {
  const first = L.data === undefined;
  L.data = m;
  if (first || !L.draft) { L.draft = { ...m.look }; L.bg = m.bg ?? "patio"; }
  // The server's cards, unless a change of yours is still waiting to be sent.
  if (first || !L.cards || !L.pending) L.cards = cleanCards(m.cards, new Set(m.owned));
  setCardThemes(L.cards);
  pref.set("cardThemes", JSON.stringify(L.cards));
  if (m.opened) (m.opened.tier === "pack" ? packResult : reveal)(m.opened);
  if (m.claimed) claimed(m.claimed);
  redraw();
}
// Every change saves after a short pause (the server drops anything you don't own).
function save() {
  clearTimeout(L.saveTimer);
  L.pending = true;
  L.saveTimer = setTimeout(() => { L.pending = false; L.send({ type: "setLook", look: L.draft, cards: L.cards, bg: L.bg }); }, 350);
  dispatchEvent(new Event("lockerchange")); // app.js re-renders (and re-applies the background)
}
function setCards(next) {
  if ([0, 1, 2, 3].some((s) => next[s] && next[s] !== L.cards[s])) L.play2At = Date.now();
  L.cards = next;
  setCardThemes(L.cards);
  save();
}
// One suit's theme ("" or null: classic); only a suit you hold all five of.
function wearSuit(theme, s) {
  if (![0, 1, 2, 3].includes(s) || (theme && !suitComplete(owned(), theme, s))) return;
  setCards({ ...L.cards, [s]: theme || null });
}
// "Use all" for a theme: it goes on every suit you hold all five of. When it already is on all of them, it comes off.
// theme "": every suit back to classic.
function useAll(theme) {
  const have = owned(), next = { ...L.cards };
  if (!theme) for (const s of [0, 1, 2, 3]) next[s] = null;
  else {
    const full = [0, 1, 2, 3].filter((s) => suitComplete(have, theme, s));
    const on = full.length && full.every((s) => next[s] === theme);
    for (const s of full) next[s] = on ? null : theme;
  }
  setCards(next);
}
// Returns true when it handled the click (the caller re-renders).
export function onLockerClick(act, el) {
  if (act === "lookPop") return openLook(), false;
  if (act === "passPop") return openPass(), false;
  if (act === "lkSaved") { pref.set("codeSaved", "1"); return true; }
  if (!act?.startsWith("lk") || !L.data) return false;
  const done = handle(act, el);
  if (done) redraw();
  return done;
}
function handle(act, el) {
  const have = owned();
  const item = el.dataset.item, it = ITEMS.get(item);
  if (act === "lkPopClose") { look().hidden = true; return false; }
  if (act === "lkDeckView") { pref.set("deckView", el.checked ? "1" : "0"); setDeckView(el.checked); return true; }
  if (act === "lkCraft") { if (it?.kind === "card" && !have.has(item) && L.data.frags >= CRAFT_COST[it.rarity]) L.send({ type: "craft", item }); return false; }
  // A locked tile: off to where it comes from.
  if (it && !owns(have, item)) { if (look().hidden) { L.tab = "crates"; L.flash = it.kind === "card" ? "pack" : "common"; } return true; }
  if (act === "lkTab") { if (TABS.some(([k]) => k === el.dataset.tab)) L.tab = el.dataset.tab; L.flash = el.dataset.flash ?? null; }
  else if (act === "lkSlot") L.slot = el.dataset.slot;
  else if (act === "lkSuit") L.suit = +el.dataset.suit || 0;
  else if (act === "lkPick") {
    const custom = !["hat", "glasses"].includes(it.slot);
    L.draft = cleanLook({ ...L.draft, ...(custom ? { base: "custom" } : {}), [it.slot]: it.key }, have);
    save();
  } else if (act === "lkBase") { L.draft = cleanLook({ ...L.draft, base: it.key }, have); save(); }
  else if (act === "lkWear") wearSuit(el.dataset.theme ?? "", +el.dataset.suit);
  else if (act === "lkUseAll") useAll(el.dataset.theme ?? "");
  else if (act === "lkBg") { L.bg = it.key; save(); }
  else if (act === "lkOpen") {
    const t = el.dataset.tier;
    if (L.data.crates[t] > 0 && canGive(t, have)) (t === "pack" ? startPack : spin)(t);
    return false;
  } else return false;
  return true;
}
// The popups draw from the same state as the screen: redraw whichever is open.
function redraw() {
  if (lookView && !lookView.hidden) lookView.firstChild.innerHTML = lockerHtml(true);
  if (passView && !passView.hidden) drawPass();
}

// What app.js asks: the background you wear, the ones you may cycle through, and whether a picture emote is yours.
export const myBg = () => L.bg ?? null;
export const ownedBgs = () => BACKGROUNDS.map(([k]) => k).filter((k) => owns(owned(), `bg:${k}`));
export function setBg(k) { if (!L.data) return; L.bg = k; save(); }
export const ownsEmote = (token) => owns(owned(), `emote:${token}`);
export const lockerLook = () => L.data?.look ?? DEFAULT_LOOK;

// ---------- overlays ----------
// One fixed layer per popup, made on first use; a tap on the dimmed backdrop closes it.
function layer(id, onClick) {
  const v = Object.assign(document.createElement("div"), { id, className: "crateview", hidden: true });
  v.innerHTML = `<div class="cvbox"></div>`;
  document.body.append(v);
  v.addEventListener("click", (e) => { if (e.target === v) v.hidden = true; else onClick?.(e); });
  return v;
}
let lookView = null, passView = null, view = null;
// It sits outside #screen, so its clicks don't reach app.js: route them to onLockerClick here.
const look = () => (lookView ??= layer("lookview", (e) => {
  const b = e.target.closest("[data-act]");
  if (b && onLockerClick(b.dataset.act, b)) dispatchEvent(new Event("lockerchange"));
}));

// The look popup: the Locker's tabs without its page, opened from a lobby.
function openLook() {
  if (!L.data) return;
  const v = look();
  v.firstChild.className = "cvbox lkpop";
  v.hidden = false;
  v.firstChild.innerHTML = lockerHtml(true);
}

// ---------- season pass ----------
function openPass() {
  if (!L.data) return;
  passView ??= layer("passview", (e) => {
    const b = e.target.closest("[data-act]");
    if (b?.dataset.act === "pvClose") passView.hidden = true;
    if (b?.dataset.act === "pvClaim") { b.disabled = true; L.send({ type: "claimTier", tier: Number(b.dataset.tier) }); }
  });
  passView.firstChild.className = "cvbox pvbox";
  passView.hidden = false;
  drawPass(true);
}
// Highest tier the player's XP reaches this season (bonus tiers past the end count too).
function tierReached(season, xp) {
  let reached = 0;
  while (tierOf(season, reached + 1).xp <= xp) reached++;
  return reached;
}
// Pass icon: an original pennant with a star.
const CREST = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v13l-7 5-7-5z" fill="#dca457" stroke="#5a3a12" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 7.2l1.4 2.9 3.1.4-2.3 2.1.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.1 3.1-.4z" fill="#fff4dc"/></svg>`;
// Everything the card and the popup draw: the season's tiers with art, rarity and state (claimed, claim, next, locked).
function passModel() {
  const { season, xp, claimed: done } = L.data.pass, pass = passFor(season), got = new Set(done);
  const len = pass.tiers.length, reached = tierReached(season, xp);
  const tiers = Array.from({ length: Math.max(len, reached + 2) }, (_, k) => {
    const n = k + 1, r = tierOf(season, n), it = r.item ? ITEMS.get(r.item) : null;
    const state = got.has(n) ? "claimed" : n <= reached ? "claim" : n === reached + 1 ? "next" : "locked";
    return { n, xp: r.xp, bonus: n > len, state, exclusive: !!it?.exclusive, kind: it ? it.kind : "crate", rarity: it ? it.rarity : r.crate,
      name: esc(it ? it.name : CRATES[r.crate].name), art: it ? itemIcon(r.item) : crateArt(r.crate) };
  });
  const prev = reached ? tierOf(season, reached).xp : 0, next = tierOf(season, reached + 1).xp;
  const days = Math.max(1, Math.ceil((seasonEndAfter(Date.now()) - Date.now()) / 86400000));
  const pct = Math.max(0, Math.min(100, ((xp - prev) / (next - prev)) * 100));
  return { name: esc(pass.name), len, reached, xp, prev, next, days, pct, ready: tiers.filter((t) => t.state === "claim").length, tiers };
}
// Play pane card: the next reward large, XP to go and how many tiers wait to be claimed; tapping it opens the pass.
export function passCard() {
  if (!L.data) return "";
  const m = passModel(), t = m.tiers[m.reached];
  return `<button type="button" class="pcard r-${t.rarity}" data-act="passPop"><span class="pcart">${t.art}</span><span class="pcmid"><span class="pkick">${m.name} pass · tier ${t.n}</span><b>${t.name}</b><span class="pcbar"><i style="width:${m.pct.toFixed(1)}%"></i></span><span class="psub">${Math.max(0, t.xp - m.xp)} XP to go${m.ready ? ` · <em>${m.ready} ready to claim</em>` : ""}</span></span><span class="pcgo">All rewards ›</span></button>`;
}
// The pass: a header with the XP bar, every tier hung on a chain (gold up to your tier, iron after), and a footer
// showing the next season-exclusive reward. Opens scrolled to the next tier; a redraw keeps the scroll position.
function drawPass(scroll = false) {
  const m = passModel(), box = passView.firstChild, old = box.querySelector(".ppscroll")?.scrollTop;
  const SEGS = 10, lit = Math.round((m.pct / 100) * SEGS);
  const seg = Array.from({ length: SEGS }, (_, k) => `<i class="${k < lit ? "on" : ""}"></i>`).join("");
  const goal = m.tiers.find((t) => t.exclusive && t.n > m.reached) ?? m.tiers[m.len - 1];
  box.innerHTML = `<div class="pphead">
  <div class="pptitle"><span class="ppcrest">${CREST}</span><h2>${m.name} pass</h2><span class="ppends">Ends in ${m.days}d</span><button type="button" class="ppx" data-act="pvClose" aria-label="Close">✕</button></div>
  <div class="ppprog"><span class="ppgem got"><b>${m.reached}</b></span><span class="ppsegs" role="progressbar" aria-label="XP to the next tier" aria-valuemin="0" aria-valuemax="${m.next - m.prev}" aria-valuenow="${m.xp - m.prev}">${seg}<span class="ppsegtxt">${m.xp - m.prev} / ${m.next - m.prev} XP</span></span><span class="ppgem"><b>${m.reached + 1}</b></span></div>
  <details class="pphow"><summary>${Math.max(0, m.next - m.xp)} XP to tier ${m.reached + 1} · how to earn</summary><p>${XP.hand} XP a hand, ${XP.place.join(" / ")} for placing 1st / 2nd / 3rd, ${XP.firstWin} for your first win each day. Bot tables count.</p></details>
</div>
<div class="ppscroll"><ol class="pplist">${m.tiers.map((t, k) => passRow(t, k, m)).join("")}</ol></div>
<div class="ppfoot r-${goal.rarity}"><span class="ppfart">${goal.art}</span><span><span class="pkick">Tier ${goal.n}${goal.exclusive ? " · only this season" : ""}</span><b>${goal.name}</b></span><span class="ppfgo">${goal.n > m.reached ? `${goal.n - m.reached} tiers to go` : "Reached"}</span></div>`;
  const list = box.querySelector(".ppscroll");
  if (scroll) { const at = list.querySelector(".pprow.next") ?? list.lastElementChild.lastElementChild; list.scrollTop = at.offsetTop - list.clientHeight / 2 + at.offsetHeight / 2; }
  else if (old != null) list.scrollTop = old;
}
// One tier: the reward card, the chain with the tier's gem, and its status (claim button, claimed, XP needed);
// rows alternate the card left and right of the chain.
function passRow(t, k, m) {
  const left = k % 2 === 0, chain = t.n <= m.reached ? "gold" : t.state === "next" ? "half" : "iron";
  const status = t.state === "claimed" ? `<span class="ppok">✓ Claimed</span>`
    : t.state === "claim" ? `<button type="button" class="ppclaim" data-act="pvClaim" data-tier="${t.n}">Claim</button>`
    : `<span class="ppxp">${t.xp} XP</span>`;
  const rarity = t.exclusive ? "Season exclusive" : t.kind === "crate" ? "Crate" : RARITY_NAME[t.rarity];
  const badge = t.state === "claimed" ? `<span class="ppcheck" aria-label="Claimed">✓</span>` : t.state === "locked" ? `<span class="pplock" aria-hidden="true">🔒</span>` : "";
  const card = `<div class="pprew r-${t.rarity} ${t.state}${t.exclusive ? " excl" : ""}"><span class="ppglow"></span><span class="ppart">${t.art}</span>${badge}<span class="pprname">${t.name}</span><span class="pprar">${rarity}</span></div>`;
  const note = `<div class="ppnote">${status}${t.state === "next" ? `<span class="psub">${Math.max(0, t.xp - m.xp)} XP to go</span>` : ""}</div>`;
  const node = `<div class="ppnode ${chain}"><span class="ppgem${t.n <= m.reached ? " got" : ""}${t.state === "next" ? " now" : ""}"><b>${t.bonus ? "+" : t.n}</b></span></div>`;
  return `<li class="pprow ${t.state}">${left ? card + node + note : note + node + card}</li>`;
}
// A tier just claimed: a crate goes to the Crates tab, an item says so in a toast.
function claimed({ crate, item, frags }) {
  if (crate) crateNote(crate, "Claimed from your pass.");
  else if (item) note(`<span class="lkbox">${itemIcon(item)}</span><span><b>${esc(ITEMS.get(item)?.name ?? item)}</b> ${frags ? `was already yours: +${frags} fragments` : "is yours. Wear it from your Locker."}</span>`);
}

// ---------- crate opening ----------
// Tap the crate: it shakes while the server rolls, bursts open, then a strip of tiles slows to a stop on the prize.
const TILE = 112, WIN_AT = 44;
function overlay() {
  view ??= layer("crateview", (e) => {
    const a = e.target.closest("[data-act]")?.dataset.act;
    if (a === "cvClose") view.hidden = true;
    if (a === "cvTap") tapCrate();
    if (a === "cvEquip") { equip(view.dataset.item); view.hidden = true; }
    if (a === "cvAgain") { const t = view.dataset.tier; if (L.data.crates[t] > 0 && canGive(t, owned())) spin(t); }
  });
  return view;
}
function spin(tier) {
  const v = overlay();
  v.hidden = false;
  v.dataset.tier = tier;
  v.dataset.state = "closed";
  v.firstChild.innerHTML = `<h2>${CRATES[tier].name}</h2><button type="button" class="cvcrate t-${tier}" data-act="cvTap" aria-label="Tap to open">${crateArt(tier)}</button>
<div class="cvreel" hidden><div class="cvstrip"></div><i class="cvline"></i></div><p class="aside cvsub">Tap the crate to open it.</p><div class="actions cvwait"><button type="button" class="btn ghost" data-act="cvClose">Close</button></div>`;
}
function tapCrate() {
  const v = overlay();
  if (v.dataset.state !== "closed") return;
  v.dataset.state = "rolling";
  v.querySelector(".cvcrate").classList.add("shake");
  v.querySelector(".cvsub").textContent = "Opening…";
  L.send({ type: "openCrate", tier: v.dataset.tier });
}
function reveal({ tier, items }) {
  const v = overlay();
  if (v.hidden || v.dataset.tier !== tier || v.dataset.state !== "rolling") return;
  v.dataset.state = "open";
  const box = v.querySelector(".cvcrate");
  box.classList.remove("shake");
  box.classList.add("burst");
  box.innerHTML = crateOpenArt(tier);
  v.querySelector(".cvwait")?.remove(); // the Close shown while waiting (an error or a dropped socket never reveals)
  const item = Array.isArray(items) ? items.find((id) => ITEMS.has(id)) : null;
  if (!item) {
    v.querySelector(".cvsub").textContent = "You already own everything this crate can hold. Yours keep for when new ones arrive.";
    v.firstChild.insertAdjacentHTML("beforeend", `<div class="actions"><button type="button" class="btn" data-act="cvClose">Close</button></div>`);
    return;
  }
  setTimeout(() => roll(v, tier, item), reduce() ? 0 : 650); // let the lid pop first
}
function roll(v, tier, item) {
  v.querySelector(".cvcrate").hidden = true;
  const reel = v.querySelector(".cvreel");
  reel.hidden = false;
  const items = reelItems(tier, WIN_AT + 6);
  items[WIN_AT] = item;
  const strip = v.querySelector(".cvstrip");
  strip.innerHTML = items.map((id) => { const it = ITEMS.get(id); return `<div class="cvtile r-${it.rarity}"><span class="lkic">${itemIcon(id)}</span><span class="lkname">${esc(it.name)}</span></div>`; }).join("");
  const mid = reel.clientWidth / 2;
  const jitter = (Math.random() - 0.5) * (TILE * 0.6);
  const end = -(WIN_AT * TILE + TILE / 2 - mid + jitter);
  strip.style.transform = "translateX(0)";
  void strip.offsetWidth;
  strip.style.transition = reduce() ? "none" : "transform 5s cubic-bezier(.08,.62,.14,1)";
  strip.style.transform = `translateX(${end}px)`;
  v.querySelector(".cvsub").textContent = "";
  const done = () => {
    const it = ITEMS.get(item);
    strip.children[WIN_AT].classList.add("won");
    v.dataset.item = item;
    const more = L.data.crates[tier] > 0 && canGive(tier, owned());
    const wearable = it.kind !== "emote";
    const sub = it.kind === "emote" ? `<span class="aside">Send it from the emote picker at any table.</span>` : "";
    v.firstChild.insertAdjacentHTML("beforeend", `<div class="cvwon r-${it.rarity}"><span class="kick">${RARITY_NAME[it.rarity]}</span><b>${esc(it.name)}</b>${sub}</div>
<div class="actions">${wearable ? `<button type="button" class="btn" data-act="cvEquip">${it.kind === "bg" ? "Use scene" : "Wear it"}</button>` : ""}${more ? `<button type="button" class="btn ghost" data-act="cvAgain">Open another</button>` : ""}<button type="button" class="btn ghost" data-act="cvClose">Close</button></div>`);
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

// Put on something just unlocked, and show it in its tab. A face card goes on its suit once you hold all five of that
// theme's cards in it.
function equip(ids) {
  const list = (Array.isArray(ids) ? ids : [ids]).map((id) => ITEMS.get(id)).filter(Boolean), have = owned();
  if (!list.length) return;
  const cards = list.filter((it) => it.kind === "card");
  if (cards.length) {
    const next = { ...L.cards };
    for (const it of cards) if (suitComplete(have, it.theme, it.suit)) next[it.suit] = it.theme;
    L.suit = cards.at(-1).suit; L.tab = "cards";
    setCards(next);
  }
  for (const it of list.filter((x) => x.kind !== "card")) {
    if (it.kind === "bg") { L.bg = it.key; L.tab = "scenes"; }
    else if (it.kind === "emote") L.tab = "emotes";
    else if (it.kind === "base") { L.draft = { ...L.draft, base: it.key }; L.tab = "skins"; }
    else { L.draft = { ...L.draft, ...(["hat", "glasses"].includes(it.slot) ? {} : { base: "custom" }), [it.slot]: it.key }; L.tab = "build"; L.slot = it.slot; }
  }
  L.draft = cleanLook(L.draft, have);
  save();
}

// ---------- notes ----------
// One toast at the bottom. A tap runs onTap (default: the Locker's Crates tab, through the link).
function note(html, onTap = () => { L.tab = "crates"; location.hash = "#locker"; }) {
  let n = document.getElementById("cratenote");
  if (!n) {
    n = Object.assign(document.createElement("button"), { id: "cratenote", className: "cratenote", type: "button" });
    document.body.append(n);
    n.addEventListener("click", () => { n.hidden = true; n._tap?.(); });
  }
  n._tap = onTap;
  n.innerHTML = html;
  n.hidden = false;
  clearTimeout(n._t);
  n._t = setTimeout(() => (n.hidden = true), 9000);
}
// A crate or card pack you just earned, with a way to open it.
// go: how a tap gets to the Locker (app.js leaves a finished table first); default, the link.
export function crateNote(tier, why = tier === "pack" ? "Tap to rip it open in your Locker." : "Tap to open it in your Locker.", go) {
  if (!isTier(tier)) return;
  const tap = () => { L.tab = "crates"; L.flash = tier; if (go) go(); else location.hash = "#locker"; };
  note(`<span class="lkbox${tier === "pack" ? " pk" : ""}" aria-hidden="true">${tier === "pack" ? packArt() : crateArt(tier)}</span><span><b>${CRATES[tier].name}!</b> ${why}</span>`, tap);
}
// XP from the match that just ended; a tap opens the pass. Asks for the fresh locker so the pass shows it.
export function xpNote({ xp, firstWin }) {
  L.send({ type: "locker" });
  note(`<span class="pvplus">+${xp} XP</span><span>${firstWin ? "<b>First win today!</b> " : ""}Tap to see your season pass.</span>`, openPass);
}
