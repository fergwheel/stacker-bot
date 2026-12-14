// Locker (#locker): build your avatar from parts, pick a premade skin, wear a card deck, a background and picture
// emotes, open crates, craft pieces, and the season pass. The server holds what you own and what you wear
// (server/locker.js); this module keeps the screen's own state and draws it. app.js routes #locker here:
// lockerHtml() for the screen, onLockerClick() for its buttons, onLocker() for each "locker" message.
// Three overlays live outside the screen so its re-renders leave them be: the crate opening (#crateview), the look
// popup opened from a lobby (#lookview) and the season pass (#passview).
import { avatarSvg } from "./avatars.js";
import { cardSvg, setCardThemes } from "./cards-svg.js";
import { CRAFT_COST, CRATES, CUSTOM_START, DEFAULT_LOOK, ITEMS, LOOT, RARITIES, RARITY_NAME, SLOTS, SLOT_NAME, THEMES, BACKGROUNDS, EMOTES, XP,
  bases, cleanLook, deckComplete, hatAllowed, owns, partsOf, passFor, piecesOf, reelItems, seasonEndAfter, tierOf } from "./cosmetics.js";
import { crateArt, crateOpenArt } from "./crate-art.js";
import { CUSTOM } from "./emote.js";
import { serverOrigin } from "./net.js";
import { setDeckView } from "./render.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pref = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };

// data: the last "locker" message (undefined until it comes). draft: the look being edited; it is saved as you go.
const L = { data: undefined, tab: "build", slot: "skin", theme: THEMES[0][0], draft: null, cards: null, bg: null, saveTimer: 0, send: () => {}, pid: "" };
const owned = () => new Set(L.data?.owned ?? []);

// Card sets and the deck-view setting apply as soon as we know them: from the last visit at once, then from the server.
try { const c = JSON.parse(pref.get("cardThemes")); if (c) setCardThemes(c); } catch { /* none saved */ }
setDeckView(pref.get("deckView") === "1");

// ---------- icons ----------
const card = (rank, suit) => rank * 8 + suit * 2 + 1;
// The bust a part's tile shows: a neutral mannequin wearing just that part, cropped to where the part is.
const MANNEQUIN = { base: "custom", skin: "light", eyes: "dots", mouth: "smile", face: "none", hair: "none", hairColor: "brown", outfit: "plain", hat: "none", glasses: "none" };
const CROP = { skin: "6 4 52 52", eyes: "14 16 36 30", mouth: "14 20 36 30", face: "12 16 40 34", glasses: "12 16 40 30", hair: "4 -2 56 56", hairColor: "8 2 48 44", hat: "4 -6 56 52", outfit: "0 18 64 46" };
export function itemIcon(id) {
  const it = ITEMS.get(id);
  if (!it) return "";
  if (it.kind === "deck") { const s = it.suit ?? 3; return cardSvg(card(it.rank ?? 10, s), { themes: { [s]: it.key } }); }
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

// ---------- the screen ----------
const TABS = [["build", "Build"], ["skins", "Skins"], ["cards", "Cards"], ["scenes", "Scenes"], ["emotes", "Emotes"], ["crates", "Crates"]];
// popup: the lobby's look popup (no page links, no crates: those wait for the Locker).
export function lockerHtml(popup = false) {
  if (L.data === undefined) return `<div class="narrow"><section class="panel"><h2>Locker</h2><p class="aside">Loading…</p></section></div>`;
  const look = L.draft, n = Object.values(L.data.crates).reduce((a, b) => a + b, 0);
  const tabs = TABS.filter(([k]) => !popup || k !== "crates");
  if (popup && L.tab === "crates") L.tab = "build";
  const bar = `<div class="lktabs" role="tablist">${tabs.map(([k, name]) => `<button type="button" role="tab" data-act="lkTab" data-tab="${k}" aria-selected="${L.tab === k}">${name}${k === "crates" && n ? ` <b class="lkbadge">${n}</b>` : ""}</button>`).join("")}</div>`;
  const body = { build: buildPane, skins: skinsPane, cards: cardsPane, scenes: scenesPane, emotes: emotesPane, crates: cratesPane }[L.tab]();
  const have = L.data.owned.length, all = LOOT.length;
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
// Decks: pick a theme to see its pieces; a complete one can be worn on the whole deck, a missing piece crafted.
function cardsPane() {
  const have = owned(), worn = L.cards[0], t = L.theme, [, name, rarity, blurb] = THEMES.find(([k]) => k === t);
  const themes = `<div class="lkslots"><button type="button" data-act="lkDeck" data-theme="" aria-pressed="${!worn}">Classic</button>${THEMES.map(([k, n]) =>
    `<button type="button" data-act="lkTheme" data-theme="${k}" aria-pressed="${t === k}">${esc(n)}${worn === k ? " ✓" : ""}</button>`).join("")}</div>`;
  const pieces = piecesOf(t), got = pieces.filter((it) => have.has(it.id)).length, done = got === pieces.length, cost = CRAFT_COST[rarity];
  const grid = `<div class="lkgrid">${pieces.map((it) => have.has(it.id) ? tile(it.id, { act: "lkNone" })
    : tile(it.id, { act: "lkCraft" }).replace("</button>", `<span class="lkname">${L.data.frags >= cost ? `Craft · ${cost}` : `${cost} fragments`}</span></button>`)).join("")}</div>`;
  const wear = done ? `<div class="actions start"><button type="button" class="btn" data-act="lkDeck" data-theme="${t}"${worn === t ? " disabled" : ""}>${worn === t ? "Wearing" : "Wear this deck"}</button></div>` : "";
  const view = `<label class="lkcheck"><input type="checkbox" data-act="lkDeckView"${pref.get("deckView") === "1" ? " checked" : ""}> Show every card in my deck (other players' plays too, on this device only)</label>`;
  return themes + `<p class="aside">${esc(name)} · ${RARITY_NAME[rarity]} · ${got} of ${pieces.length} piece${pieces.length === 1 ? "" : "s"}. ${esc(blurb)}. A deck is worn whole once you hold every piece; a piece you already hold gives fragments, and fragments craft a missing one.</p>` + grid + wear + view;
}
// Backgrounds: yours shows on your own screens; at a table, everyone sees the host's.
function scenesPane() {
  return `<p class="aside">Your scene. At a table everyone sees the host's, so host a table to show yours off.</p><div class="lkgrid">${BACKGROUNDS.map(([k]) => tile(`bg:${k}`, { on: L.bg === k, act: "lkBg" })).join("")}</div>`;
}
function emotesPane() {
  return `<p class="aside">Phrases and pictures you can send at a table, next to any emoji or typed message. Locked ones come from crates.</p><div class="lkgrid">${EMOTES.map(([k]) => tile(`emote:${k}`, { act: "lkNone" })).join("")}</div>`;
}
function cratesPane() {
  const c = L.data.crates;
  const how = { common: "Win a match or come back tomorrow for one.", rare: "From wins and daily crates (15%) and the season pass.", epic: "From wins and daily crates (4%) and the season pass.", legendary: "From wins and daily crates (1%) and the season pass." };
  const box = (tier) => `<div class="lkcrate t-${tier}"><button type="button" class="lkbox" data-act="lkOpen" data-tier="${tier}" aria-label="Open a ${CRATES[tier].name}"${c[tier] ? "" : " disabled"}>${crateArt(tier)}</button><div><b>${CRATES[tier].name}</b> <span class="lkcount">×${c[tier]}</span>
<p class="aside">${how[tier]}</p>
<p class="lkodds">${RARITIES.map((r) => `<span class="r-${r}">${RARITY_NAME[r]} ${CRATES[tier].odds[r]}%</span>`).join("")}</p>
<button type="button" class="btn" data-act="lkOpen" data-tier="${tier}"${c[tier] ? "" : " disabled"}>Open</button></div></div>`;
  return Object.keys(CRATES).filter((t) => t === "common" || c[t] > 0).map(box).join("") + `<p class="aside">A crate never gives an avatar item you already own; a deck piece you hold turns into fragments. Every finished match at any table counts, bots included.</p>`;
}
// Until you tick "I saved it", the Locker reminds you that your player code is the only way back to it.
function nudgeHtml() {
  if (pref.get("codeSaved") === "1" || (!L.data.owned.length && !L.data.pass.xp)) return "";
  return `<div class="lknudge"><p><b>Save your player code.</b> There are no accounts: if this browser forgets you, your Locker is gone. Copy the link and open it on your other device, or keep it somewhere safe.</p>
<div class="linkrow"><input id="lklink" class="link" readonly value="${esc(`${serverOrigin()}/#code=${L.pid}`)}" aria-label="Link that moves your player to another device" onfocus="this.select()"><button type="button" class="btn ghost" data-act="copy" data-src="lklink">Copy</button><button type="button" class="btn ghost" data-act="lkSaved">I saved it</button></div></div>`;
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
  if (first || !L.draft) { L.draft = { ...m.look }; L.cards = { ...m.cards }; L.bg = m.bg ?? "patio"; }
  setCardThemes(m.cards);
  pref.set("cardThemes", JSON.stringify(m.cards));
  if (m.opened) reveal(m.opened);
  if (m.claimed) claimed(m.claimed);
  if (m.daily) crateNote(m.daily, "Your daily crate. Tap to open it in your Locker.");
  if (m.gift) L.gift = m.gift; // shown by showGift once no tutorial or tour is on screen
  redraw();
}
// Every change saves after a short pause (the server drops anything you don't own).
function save() {
  clearTimeout(L.saveTimer);
  L.saveTimer = setTimeout(() => L.send({ type: "setLook", look: L.draft, cards: L.cards, bg: L.bg }), 350);
  dispatchEvent(new Event("lockerchange")); // app.js re-renders (and re-applies the background)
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
  if (act === "lkCraft") { if (L.data.frags >= CRAFT_COST[it.rarity]) L.send({ type: "craft", item }); return false; }
  if (it && !owns(have, item)) { if (look().hidden) L.tab = "crates"; return true; } // a locked tile: off to the crates
  if (act === "lkTab") L.tab = el.dataset.tab;
  else if (act === "lkSlot") L.slot = el.dataset.slot;
  else if (act === "lkTheme") L.theme = el.dataset.theme;
  else if (act === "lkPick") {
    const custom = !["hat", "glasses"].includes(it.slot);
    L.draft = cleanLook({ ...L.draft, ...(custom ? { base: "custom" } : {}), [it.slot]: it.key }, have);
    save();
  } else if (act === "lkBase") { L.draft = cleanLook({ ...L.draft, base: it.key }, have); save(); }
  else if (act === "lkBg") { L.bg = it.key; save(); }
  else if (act === "lkDeck") { wearDeck(el.dataset.theme || null); save(); }
  else if (act === "lkOpen") { if (L.data.crates[el.dataset.tier] > 0) spin(el.dataset.tier); return false; }
  else return false;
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
let lookView = null, passView = null, giftView = null, view = null;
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

// The one-time gift (PROTOCOL.md, "Locker"): its message and crates, with a way to open them. app.js calls this
// whenever the coach is idle; it shows a gift that is waiting, once.
export function showGift() {
  const g = L.gift;
  if (!g) return;
  L.gift = null;
  giftView ??= layer("giftview", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "gfClose" || act === "gfOpen") giftView.hidden = true;
    if (act === "gfOpen") { L.tab = "crates"; location.hash = "#locker"; }
  });
  giftView.firstChild.className = "cvbox gfbox";
  giftView.firstChild.innerHTML = `<span class="kick">${esc(g.title)}</span><h2 class="gfmsg">${esc(g.message)}</h2>
<div class="gfcrates">${g.crates.filter((t) => CRATES[t]).map((t) => `<span class="r-${t}"><span class="lkbox" aria-hidden="true">${crateArt(t)}</span>${esc(CRATES[t].name)}</span>`).join("")}</div>
<div class="actions"><button type="button" class="btn" data-act="gfOpen">Open them</button><button type="button" class="btn ghost" data-act="gfClose">Later</button></div>`;
  giftView.hidden = false;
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
    if (a === "cvAgain") { const t = view.dataset.tier; if (L.data.crates[t] > 0) spin(t); }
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
function reveal({ tier, item, frags }) {
  const v = overlay();
  if (v.hidden || v.dataset.tier !== tier || v.dataset.state !== "rolling") return;
  v.dataset.state = "open";
  const box = v.querySelector(".cvcrate");
  box.classList.remove("shake");
  box.classList.add("burst");
  box.innerHTML = crateOpenArt(tier);
  v.querySelector(".cvwait")?.remove(); // the Close shown while waiting (an error or a dropped socket never reveals)
  if (!item) {
    v.querySelector(".cvsub").textContent = "You already own everything in this crate. Nice.";
    v.firstChild.insertAdjacentHTML("beforeend", `<div class="actions"><button type="button" class="btn" data-act="cvClose">Close</button></div>`);
    return;
  }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(() => roll(v, tier, item, frags, reduce), reduce ? 0 : 650); // let the lid pop first
}
function roll(v, tier, item, frags, reduce) {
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
  strip.style.transition = reduce ? "none" : "transform 5s cubic-bezier(.08,.62,.14,1)";
  strip.style.transform = `translateX(${end}px)`;
  v.querySelector(".cvsub").textContent = "";
  const done = () => {
    const it = ITEMS.get(item);
    strip.children[WIN_AT].classList.add("won");
    v.dataset.item = item;
    const more = L.data.crates[tier] > 0;
    const dup = frags > 0, wearable = !dup && it.kind !== "emote" && (it.kind !== "deck" || deckComplete(owned(), it.key));
    const sub = dup ? `<span class="aside">Already yours: +${frags} fragments</span>`
      : it.kind === "deck" ? `<span class="aside">${piecesOf(it.key).filter((p) => owned().has(p.id)).length} of ${piecesOf(it.key).length} pieces</span>`
      : it.kind === "emote" ? `<span class="aside">Send it from the emote picker at any table.</span>` : "";
    v.firstChild.insertAdjacentHTML("beforeend", `<div class="cvwon r-${it.rarity}"><span class="kick">${RARITY_NAME[it.rarity]}</span><b>${esc(it.name)}</b>${sub}</div>
<div class="actions">${wearable ? `<button type="button" class="btn" data-act="cvEquip">${it.kind === "deck" ? "Wear deck" : it.kind === "bg" ? "Use scene" : "Wear it"}</button>` : ""}${more ? `<button type="button" class="btn ghost" data-act="cvAgain">Open another</button>` : ""}<button type="button" class="btn ghost" data-act="cvClose">Close</button></div>`);
  };
  if (reduce) done();
  else strip.addEventListener("transitionend", done, { once: true });
}
function equip(id) {
  const it = ITEMS.get(id);
  if (!it) return;
  if (it.kind === "deck") { wearDeck(it.key); L.theme = it.key; L.tab = "cards"; }
  else if (it.kind === "bg") { L.bg = it.key; L.tab = "scenes"; }
  else if (it.kind === "base") { L.draft = { ...L.draft, base: it.key }; L.tab = "skins"; }
  else { L.draft = { ...L.draft, ...(["hat", "glasses"].includes(it.slot) ? {} : { base: "custom" }), [it.slot]: it.key }; L.tab = "build"; L.slot = it.slot; }
  L.draft = cleanLook(L.draft, owned());
  save();
}

// The whole deck in one theme (null: classic).
function wearDeck(theme) {
  L.cards = { 0: theme, 1: theme, 2: theme, 3: theme };
  setCardThemes(L.cards);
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
// A crate you just earned, with a way to open it.
// go: how a tap gets to the Locker (app.js leaves a finished table first); default, the link.
export function crateNote(tier, why = "Tap to open it in your Locker.", go) {
  const tap = go ? () => { L.tab = "crates"; go(); } : undefined;
  note(`<span class="lkbox" aria-hidden="true">${crateArt(tier)}</span><span><b>${CRATES[tier].name}!</b> ${why}</span>`, tap);
}
// XP from the match that just ended; a tap opens the pass. Asks for the fresh locker so the pass shows it.
export function xpNote({ xp, matchXp = xp, firstWin }) {
  L.send({ type: "locker" });
  note(`<span class="pvplus">+${matchXp} XP</span><span>${firstWin ? "<b>First win today!</b> " : ""}Tap to see your season pass.</span>`, openPass);
}
