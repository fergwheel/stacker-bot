// Lockers: each person's crates and card packs, unlocked cosmetics and chosen look. An append-only JSON-lines file
// replayed at startup, keyed by the browser id (pid), like the leaderboard. Lines:
//   { type: "crate", id, tier, t }         a crate or pack earned (tier "win": first place, "pack": second place)
//   { type: "open",  id, tier, items, t }  one of that tier opened; items is what it gave (cosmetics.js rollCrate)
//   { type: "look",  id, look, cards }     the look and face cards worn (already checked against what id owned)
// What a crate or pack gives is rolled here and written before the client sees it, so the opening animation only
// shows a result that is already yours. Lines from older versions (tier "second", "deck:" items, a single item)
// are skipped or read as far as they still make sense.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { CRATES, ITEMS, cleanCards, cleanLook, isTier, rollCrate } from "../client/cosmetics.js";

const noCrates = () => Object.fromEntries(Object.keys(CRATES).map((t) => [t, 0]));

export function openLocker(file) {
  const lockers = new Map(); // id → { crates: { win, pack }, owned: Set, look, cards }
  const of = (id) => {
    let l = lockers.get(id);
    if (!l) lockers.set(id, (l = { crates: noCrates(), owned: new Set(), look: null, cards: null }));
    return l;
  };

  function apply(line) {
    if (typeof line.id !== "string" || !line.id) return;
    const l = of(line.id);
    if (line.type === "crate" && isTier(line.tier)) l.crates[line.tier]++;
    else if (line.type === "open" && isTier(line.tier)) {
      l.crates[line.tier] = Math.max(0, l.crates[line.tier] - 1);
      const items = Array.isArray(line.items) ? line.items : [line.item];
      for (const it of items) if (typeof it === "string" && ITEMS.has(it)) l.owned.add(it);
    } else if (line.type === "look") {
      l.look = cleanLook(line.look, l.owned);
      l.cards = cleanCards(line.cards, l.owned);
    }
  }
  if (file) {
    mkdirSync(path.dirname(file), { recursive: true });
    if (existsSync(file))
      for (const s of readFileSync(file, "utf8").split("\n"))
        try {
          if (s) apply(JSON.parse(s));
        } catch {} // a torn last line from a crash is skipped
  }
  const write = (line) => {
    apply(line);
    if (file) appendFileSync(file, JSON.stringify(line) + "\n");
  };

  return {
    grant: (id, tier, t = Date.now()) => isTier(tier) && write({ type: "crate", id, tier, t }),
    // Opens one crate or pack: { items } or { error }. items is [] when you already own everything it can hold;
    // then nothing is used up (it keeps for when new items arrive).
    open(id, tier, rand = Math.random, t = Date.now()) {
      if (!isTier(tier)) return { error: "no such crate" };
      const l = of(id);
      if (l.crates[tier] < 1) return { error: tier === "pack" ? "no card pack to open" : "no crate to open" };
      const items = rollCrate(tier, l.owned, rand);
      if (items.length) write({ type: "open", id, tier, items, t });
      return { items };
    },
    // Wear a look and face cards. Anything not owned is dropped back to the default, silently.
    setLook(id, look, cards) {
      const l = of(id);
      write({ type: "look", id, look: cleanLook(look, l.owned), cards: cleanCards(cards ?? l.cards, l.owned) });
    },
    // What the locker screen shows.
    get(id) {
      const l = lockers.get(id);
      return { crates: { ...noCrates(), ...l?.crates }, owned: [...(l?.owned ?? [])], look: l?.look ?? cleanLook(null), cards: l?.cards ?? cleanCards(null), picked: !!l?.look };
    },
    // The face cards a seat's cards are drawn with (in their hand and on the pile, for everyone): the cards map, or
    // null when every card is classic.
    cardsOf(id) {
      const c = typeof id === "string" && lockers.get(id)?.cards;
      return c && Object.values(c).some(Boolean) ? c : null;
    },
    // The look a seat shows, or null for someone who never picked one (they show the plain default).
    lookOf: (id) => (typeof id === "string" && lockers.get(id)?.look) || null,
  };
}
