// Lockers: each person's crates, unlocks, fragments, season-pass XP and chosen look. An append-only JSON-lines file
// replayed at startup, keyed by the browser id (pid), like the leaderboard. Lines:
//   { type: "crate", id, tier, daily, t }          a crate earned (tier: a CRATES quality; old "win"/"second" = common);
//                                                  daily: the day ("YYYY-MM-DD") when it is that day's daily crate;
//                                                  gift: the key of the one-time gift it came in (see giftDone)
//   { type: "open",  id, tier, item, frags, t }    one crate opened; item is what it gave (null: nothing left), frags
//                                                  the fragments it gave instead when item was already held
//   { type: "craft", id, item, cost, t }           fragments spent on a missing deck piece
//   { type: "xp",    id, season, xp, firstWin, t } XP earned in a season; firstWin: the day ("YYYY-MM-DD") whose
//                                                  first-win bonus this was
//   { type: "claim", id, season, tier, item, crate, frags, t }  a pass tier's reward taken
//   { type: "look",  id, look, cards, bg }         the look, deck and background worn (already checked against what id owned)
// Every roll and check happens here and is written before the client sees it, so the opening animation only shows a
// result that is already yours.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { CRAFT_COST, CRATES, FRAGMENTS, ITEMS, KEPT, OLD_TIERS, cleanBg, cleanCards, cleanLook, owns, rollCrate, tierOf } from "../client/cosmetics.js";

const QUALITIES = Object.keys(CRATES);
const noCrates = () => Object.fromEntries(QUALITIES.map((q) => [q, 0]));

// kept(id): whether id was an account by the end of KEEP_SEASON, so it also holds what was free before the Locker
// (cosmetics.js KEPT). Derived each time, never written: the leaderboard knows when each id took its first name.
export function openLocker(file, kept = () => false) {
  const lockers = new Map(); // id → { crates, owned: Set, frags, pass: Map season → { xp, claimed: Set }, firstWinDay, dailyDay, look, cards, bg }
  // A crate tier as written, old names mapped; null for anything else (not "constructor" and the like).
  const tierName = (tier) => (typeof tier !== "string" ? null : Object.hasOwn(CRATES, tier) ? tier : Object.hasOwn(OLD_TIERS, tier) ? OLD_TIERS[tier] : null);
  const of = (id) => {
    let l = lockers.get(id);
    if (!l) lockers.set(id, (l = { crates: noCrates(), owned: new Set(), frags: 0, pass: new Map(), firstWinDay: null, dailyDay: null, gifts: new Set(), look: null, cards: null, bg: null }));
    return l;
  };
  const passOf = (l, season) => {
    let p = l.pass.get(season);
    if (!p) l.pass.set(season, (p = { xp: 0, claimed: new Set() }));
    return p;
  };
  const num = (x) => (Number.isFinite(x) ? x : 0);
  // Everything id holds: its own unlocks, plus the kept items for an account from before the Locker.
  const ownedOf = (id, l) => (kept(id) ? new Set([...l.owned, ...KEPT]) : l.owned);

  function apply(line) {
    if (typeof line.id !== "string" || !line.id) return;
    const l = of(line.id);
    const tier = tierName(line.tier);
    if (line.type === "crate" && tier) {
      l.crates[tier]++;
      if (typeof line.daily === "string") l.dailyDay = line.daily;
      if (typeof line.gift === "string") l.gifts.add(line.gift);
    }
    else if (line.type === "open" && tier) {
      l.crates[tier] = Math.max(0, l.crates[tier] - 1);
      if (typeof line.item === "string") l.owned.add(line.item);
      l.frags += num(line.frags);
    } else if (line.type === "craft" && typeof line.item === "string") {
      l.frags -= num(line.cost);
      l.owned.add(line.item);
    } else if (line.type === "xp" && typeof line.season === "string") {
      passOf(l, line.season).xp += num(line.xp);
      if (typeof line.firstWin === "string") l.firstWinDay = line.firstWin;
    } else if (line.type === "claim" && typeof line.season === "string") {
      passOf(l, line.season).claimed.add(line.tier);
      if (typeof line.item === "string") l.owned.add(line.item);
      const q = tierName(line.crate);
      if (q) l.crates[q]++;
      l.frags += num(line.frags);
    } else if (line.type === "look") {
      const owned = ownedOf(line.id, l);
      l.look = cleanLook(line.look, owned);
      l.cards = cleanCards(line.cards, owned);
      l.bg = cleanBg(line.bg, owned);
    }
  }
  if (file) {
    mkdirSync(path.dirname(file), { recursive: true });
    if (existsSync(file)) {
      const text = readFileSync(file, "utf8");
      for (const s of text.split("\n"))
        try {
          if (s) apply(JSON.parse(s));
        } catch {} // a torn last line from a crash is skipped
      if (text && !text.endsWith("\n")) appendFileSync(file, "\n"); // so the next line isn't glued onto the torn one
    }
  }
  const write = (line) => {
    apply(line);
    if (file) appendFileSync(file, JSON.stringify(line) + "\n");
  };
  // An item you get: new, or fragments if you already hold it.
  const gain = (owned, item) => ({ item, frags: owned.has(item) ? FRAGMENTS[ITEMS.get(item).rarity] ?? 0 : 0 });

  return {
    // daily: the day this is the daily crate for (see dailyDone); gift: the one-time gift it belongs to (see giftDone).
    grant: (id, tier, t = Date.now(), daily = null, gift = null) => typeof tier === "string" && Object.hasOwn(CRATES, tier) &&
      write({ type: "crate", id, tier, ...(daily ? { daily } : {}), ...(gift ? { gift } : {}), t }),
    dailyDone: (id, day) => lockers.get(id)?.dailyDay === day,
    giftDone: (id, key) => !!lockers.get(id)?.gifts.has(key),
    // Opens one crate: { item, frags } (item null if nothing is left; frags > 0 for a repeat), or { error }.
    open(id, tier, rand = Math.random, t = Date.now()) {
      if (typeof tier !== "string" || !Object.hasOwn(CRATES, tier)) return { error: "no such crate" };
      const l = of(id);
      if (l.crates[tier] < 1) return { error: "no crate to open" };
      const owned = ownedOf(id, l);
      const rolled = rollCrate(tier, owned, rand);
      const got = rolled ? gain(owned, rolled) : { item: null, frags: 0 };
      write({ type: "open", id, tier, ...got, t });
      return got;
    },
    // Spend fragments on a missing deck piece: { item } or { error }.
    craft(id, item, t = Date.now()) {
      const it = typeof item === "string" && ITEMS.get(item);
      if (!it || it.kind !== "deck") return { error: "not a deck piece" };
      const l = of(id);
      if (l.owned.has(item)) return { error: "already yours" };
      const cost = CRAFT_COST[it.rarity];
      if (l.frags < cost) return { error: "not enough fragments" };
      write({ type: "craft", id, item, cost, t });
      return { item };
    },
    // XP for a season. firstWin: the day whose first-win bonus this is (see firstWinDone).
    addXp(id, season, xp, { firstWin = null, t = Date.now() } = {}) {
      if (!(xp > 0)) return;
      write(firstWin ? { type: "xp", id, season, xp, firstWin, t } : { type: "xp", id, season, xp, t });
    },
    firstWinDone: (id, day) => lockers.get(id)?.firstWinDay === day,
    // Take pass tier n's reward: { item, frags } or { crate }, or { error }.
    claim(id, season, n, t = Date.now()) {
      const reward = typeof season === "string" && tierOf(season, n);
      if (!reward) return { error: "no such tier" };
      const l = of(id);
      const p = passOf(l, season);
      if (p.claimed.has(n)) return { error: "already claimed" };
      if (p.xp < reward.xp) return { error: "not reached yet" };
      const got = reward.item ? gain(ownedOf(id, l), reward.item) : { crate: reward.crate };
      write({ type: "claim", id, season, tier: n, ...got, t });
      return got;
    },
    // Wear a look, a deck and a background. Anything not owned is dropped back to the default, silently; a field
    // left out keeps what was worn.
    setLook(id, look, cards, bg) {
      const l = of(id), owned = ownedOf(id, l);
      write({ type: "look", id, look: cleanLook(look ?? l.look, owned), cards: cleanCards(cards ?? l.cards, owned), bg: cleanBg(bg ?? l.bg, owned) });
    },
    // What the locker screen shows. pass: XP and claimed tiers in the season asked about.
    get(id, season = null) {
      const l = lockers.get(id);
      const p = season && l?.pass.get(season);
      return { crates: { ...(l?.crates ?? noCrates()) }, owned: [...ownedOf(id, l ?? { owned: new Set() })], frags: l?.frags ?? 0, pass: { season, xp: p?.xp ?? 0, claimed: [...(p?.claimed ?? [])] },
        look: l?.look ?? cleanLook(null), cards: l?.cards ?? cleanCards(null), bg: l?.bg ?? "patio", picked: !!l?.look };
    },
    // The deck a seat's cards are drawn with (in their hand and on the pile, for everyone), or null for none.
    cardsOf(id) {
      const c = typeof id === "string" && lockers.get(id)?.cards;
      return c && Object.values(c).some(Boolean) ? c : null;
    },
    // The look a seat shows, or null for someone who never picked one (they show the plain default).
    bgOf: (id) => (typeof id === "string" && lockers.get(id)?.bg) || "patio",
    // Whether id may use an item (free ones: everyone).
    has: (id, item) => owns(ownedOf(id, lockers.get(id) ?? { owned: new Set() }), item),
    lookOf: (id) => (typeof id === "string" && lockers.get(id)?.look) || null,
  };
}
