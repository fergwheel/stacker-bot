// Lockers: each person's crates, unlocked cosmetics and chosen look. An append-only JSON-lines file replayed at
// startup, keyed by the browser id (pid), like the leaderboard. Lines:
//   { type: "crate", id, tier, t }        a crate earned (tier "win": first place, "second": second place)
//   { type: "open",  id, tier, item, t }  one crate of that tier opened; item is what it gave (null: owned everything)
//   { type: "look",  id, look, cards }    the look and card sets worn (already checked against what id owned)
// What a crate gives is rolled here (cosmetics.js rollCrate) and written before the client sees it, so the opening
// animation only shows a result that is already yours.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { CRATES, cleanCards, cleanLook, rollCrate } from "../client/cosmetics.js";

export function openLocker(file) {
  const lockers = new Map(); // id → { crates: { win, second }, owned: Set, look, cards }
  const isTier = (tier) => typeof tier === "string" && Object.hasOwn(CRATES, tier); // not "constructor" and the like
  const of = (id) => {
    let l = lockers.get(id);
    if (!l) lockers.set(id, (l = { crates: { win: 0, second: 0 }, owned: new Set(), look: null, cards: null }));
    return l;
  };

  function apply(line) {
    if (typeof line.id !== "string" || !line.id) return;
    const l = of(line.id);
    if (line.type === "crate" && isTier(line.tier)) l.crates[line.tier]++;
    else if (line.type === "open" && isTier(line.tier)) {
      l.crates[line.tier] = Math.max(0, l.crates[line.tier] - 1);
      if (typeof line.item === "string") l.owned.add(line.item);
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
    // Opens one crate: { item } (null if you own everything), or { error }.
    open(id, tier, rand = Math.random, t = Date.now()) {
      if (!isTier(tier)) return { error: "no such crate" };
      const l = of(id);
      if (l.crates[tier] < 1) return { error: "no crate to open" };
      const item = rollCrate(tier, l.owned, rand);
      write({ type: "open", id, tier, item, t });
      return { item };
    },
    // Wear a look and card sets. Anything not owned is dropped back to the default, silently.
    setLook(id, look, cards) {
      const l = of(id);
      write({ type: "look", id, look: cleanLook(look, l.owned), cards: cleanCards(cards ?? l.cards, l.owned) });
    },
    // What the locker screen shows.
    get(id) {
      const l = lockers.get(id);
      return { crates: { ...(l?.crates ?? { win: 0, second: 0 }) }, owned: [...(l?.owned ?? [])], look: l?.look ?? cleanLook(null), cards: l?.cards ?? cleanCards(null), picked: !!l?.look };
    },
    // The card sets a seat's cards are drawn with (in their hand and on the pile, for everyone), or null for none.
    cardsOf(id) {
      const c = typeof id === "string" && lockers.get(id)?.cards;
      return c && Object.values(c).some(Boolean) ? c : null;
    },
    // The look a seat shows, or null for someone who never picked one (they show the plain default).
    lookOf: (id) => (typeof id === "string" && lockers.get(id)?.look) || null,
  };
}
