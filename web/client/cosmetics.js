// Cosmetics catalog: every avatar part, premade skin and face card, their rarity, what is free, and how crates and
// card packs roll. Data only, no drawing (avatars.js and card-art.js draw). Shared: the server imports it to check
// looks and roll crates and packs, so what one gives and what you may wear are decided there.
//
// Item ids: "<slot>:<key>" for a part (e.g. "hat:crown"), "base:<key>" for a premade skin, and
// "card:<theme>:<suit>:<rank>" for one face card: suit 0-3 is ♠ ♣ ♦ ♥ (engine/cards.js order), rank one of J Q K A 2.
//
// A look is { base, skin, eyes, mouth, face, hair, hairColor, outfit, hat, glasses }. base "custom" builds the bust
// from the parts; any other base is a premade skin, and of the parts only hat and glasses apply (no hat on a skin
// that already wears one). Cards are a map { "<suit>:<rank>": theme | null } with all 20 keys (CARD_KEYS): which
// theme each face card is drawn in (null: the classic face).

export const RARITIES = ["common", "rare", "epic", "legendary"];
export const RARITY_NAME = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };

// The creator's tabs, in order. Every slot but skin and hairColor has a "none".
export const SLOTS = ["skin", "eyes", "mouth", "face", "hair", "hairColor", "outfit", "hat", "glasses"];
export const SLOT_NAME = { skin: "Skin", eyes: "Eyes", mouth: "Mouth", face: "Face", hair: "Hair", hairColor: "Hair color", outfit: "Outfit", hat: "Hat", glasses: "Glasses" };

// [key, name, rarity]; rarity "free" is unlocked for everyone.
const PARTS = {
  skin: [["porcelain", "Porcelain", "free"], ["light", "Light", "free"], ["tan", "Tan", "free"], ["golden", "Golden", "free"], ["brown", "Brown", "free"], ["deep", "Deep", "free"],
    ["lime", "Lime", "rare"], ["sky", "Sky", "rare"], ["lilac", "Lilac", "rare"], ["undead", "Undead", "epic"], ["gilded", "Gilded", "legendary"]],
  eyes: [["none", "None", "free"], ["dots", "Dots", "free"], ["happy", "Happy", "free"], ["wide", "Wide", "free"],
    ["sleepy", "Sleepy", "common"], ["wink", "Wink", "rare"], ["angry", "Angry", "rare"], ["dizzy", "Dizzy", "rare"], ["hearts", "Hearts", "epic"], ["stars", "Starry", "epic"], ["laser", "Laser", "legendary"]],
  mouth: [["none", "None", "free"], ["smile", "Smile", "free"], ["flat", "Flat", "free"], ["grin", "Grin", "free"],
    ["o", "Surprised", "common"], ["smirk", "Smirk", "common"], ["frown", "Frown", "common"], ["tongue", "Tongue", "rare"], ["teeth", "Toothy", "rare"], ["fangs", "Fangs", "epic"]],
  face: [["none", "None", "free"], ["blush", "Blush", "free"],
    ["freckles", "Freckles", "common"], ["bandaid", "Band-aid", "common"], ["mustache", "Mustache", "rare"], ["beard", "Beard", "rare"], ["scar", "Scar", "rare"], ["paint", "War paint", "epic"]],
  hair: [["none", "None", "free"], ["short", "Short", "free"], ["part", "Side part", "free"],
    ["long", "Long", "common"], ["buzz", "Buzz", "common"], ["bun", "Bun", "rare"], ["mohawk", "Mohawk", "rare"], ["afro", "Afro", "rare"], ["pigtails", "Pigtails", "rare"], ["spiky", "Spiky", "epic"], ["flame", "Flame", "legendary"]],
  hairColor: [["black", "Black", "free"], ["brown", "Brown", "free"], ["blonde", "Blonde", "free"], ["ginger", "Ginger", "free"], ["grey", "Grey", "free"],
    ["pink", "Pink", "rare"], ["blue", "Blue", "rare"], ["green", "Green", "rare"], ["violet", "Violet", "epic"]],
  outfit: [["plain", "Plain", "free"], ["redtee", "Red tee", "free"], ["bluetee", "Blue tee", "free"], ["hoodie", "Hoodie", "free"],
    ["stripes", "Sailor", "common"], ["overalls", "Overalls", "common"], ["hawaiian", "Hawaiian", "rare"], ["jersey", "Jersey", "rare"], ["suit", "Suit", "rare"], ["labcoat", "Lab coat", "epic"], ["tux", "Tuxedo", "epic"], ["armor", "Armor", "epic"], ["robe", "Royal robe", "legendary"]],
  hat: [["none", "None", "free"],
    ["beanie", "Beanie", "common"], ["cap", "Cap", "common"], ["backcap", "Backwards cap", "common"], ["party", "Party hat", "common"], ["chef", "Chef", "rare"], ["cowboy", "Cowboy", "rare"], ["tophat", "Top hat", "rare"], ["propeller", "Propeller", "rare"], ["tricorn", "Tricorn", "epic"], ["horns", "Horns", "epic"], ["halo", "Halo", "epic"], ["crown", "Crown", "legendary"]],
  glasses: [["none", "None", "free"],
    ["round", "Round", "common"], ["shades", "Shades", "common"], ["eyepatch", "Eye patch", "rare"], ["goggles", "Goggles", "rare"], ["3d", "3D glasses", "rare"], ["starry", "Star shades", "epic"], ["monocle", "Monocle", "epic"], ["pixel", "Pixel shades", "legendary"]],
};

// Premade skins: [key, name, rarity, hat?]. hat false: it already wears one, so the hat slot is off.
const BASES = [["plain", "Default", "free", true], ["custom", "Your own", "free", true],
  ["frog", "Frog", "rare", true], ["cat", "Cat", "rare", true], ["duck", "Duck", "rare", true], ["ghost", "Ghost", "rare", true], ["doctor", "Doctor", "rare", true],
  ["zombie", "Zombie", "epic", true], ["skeleton", "Skeleton", "epic", true], ["alien", "Alien", "epic", true], ["shark", "Shark", "epic", true], ["cowboy", "Cowboy", "epic", false], ["wizard", "Wizard", "epic", false],
  ["vampire", "Vampire", "legendary", true], ["robot", "Robot", "legendary", true]];

// Face-card themes. Each theme is 20 cards (J Q K A 2 of each suit), each its own item, pulled from card packs.
// { key, name, blurb, suits?, cards? }: suits names the theme's take on ♠ ♣ ♦ ♥ (default: the suit names);
// cards names single cards by "<suit>:<rank>" (default: "<theme> <rank><suit symbol>"). The art is card-art.js ART[key], or card-full.js for a full-art theme;
// a theme with no art yet still works, its cards just draw the classic face.
export const THEMES = [
  { key: "substances", name: "Substances", blurb: "Beers, weed, narcotics and psychedelics, one suit each",
    suits: ["Beers", "Weed", "Narcotics", "Psychedelics"],
    cards: { "0:J": "Natty Ice", "0:Q": "Busch Light", "0:K": "Coors Light", "0:A": "Sapporo", "0:2": "Spotted Cow",
      "1:J": "Joint", "1:Q": "Pipe", "1:K": "Edible", "1:A": "Vaporizer", "1:2": "Chops",
      "2:J": "Cocaine", "2:Q": "Heroin", "2:K": "Fentanyl", "2:A": "Nitrous", "2:2": "Adderall",
      "3:J": "Shrooms", "3:Q": "Acid", "3:K": "Salvia", "3:A": "Ayahuasca", "3:2": "DMT Cart" } },
  { key: "cms", name: "CMS Athletics", blurb: "Stags and Athenas: swim and dive, baseball, track, and the strangest intramurals",
    suits: ["Swim & Dive", "Baseball", "Track & Field", "Intramurals"],
    cards: { "0:J": "Freestyle", "0:Q": "Butterfly", "0:K": "Lifeguard", "0:A": "Anchor Leg", "0:2": "High Dive",
      "1:J": "Catcher", "1:Q": "Pitcher", "1:K": "Slugger", "1:A": "Grand Slam", "1:2": "Home Run",
      "2:J": "Hurdler", "2:Q": "Relay", "2:K": "Shot Put", "2:A": "Long Jump", "2:2": "Javelin",
      "3:J": "Dodgeball", "3:Q": "Cornhole", "3:K": "Trivia Night", "3:A": "Bowling", "3:2": "Innertube Polo" } },
];
export const SUIT_NAMES = ["Spades", "Clubs", "Diamonds", "Hearts"];
export const SUIT_SYMS = ["♠", "♣", "♦", "♥"];
// The themed ranks, low to high, and each one's rarity: the 2 (the top card) is the legendary pull.
export const CARD_RANKS = ["J", "Q", "K", "A", "2"];
export const RANK_RARITY = { J: "common", Q: "rare", K: "rare", A: "epic", 2: "legendary" };
export const RANK_WORD = { J: "Jack", Q: "Queen", K: "King", A: "Ace", 2: "Two" };
// Every "<suit>:<rank>" key of a cards map, suit by suit.
export const CARD_KEYS = [0, 1, 2, 3].flatMap((s) => CARD_RANKS.map((r) => `${s}:${r}`));
export const themeOf = (key) => THEMES.find((t) => t.key === key) ?? null;
export const themeSuitName = (t, s) => t?.suits?.[s] ?? SUIT_NAMES[s];

// id → { id, kind: "part" | "base" | "card", slot?, key, name, rarity }; a card also has theme, suit, rank, ck
// ("<suit>:<rank>", its key in a cards map).
export const ITEMS = new Map();
for (const [slot, list] of Object.entries(PARTS)) for (const [key, name, rarity] of list) ITEMS.set(`${slot}:${key}`, { id: `${slot}:${key}`, kind: "part", slot, key, name, rarity });
for (const [key, name, rarity, hat] of BASES) ITEMS.set(`base:${key}`, { id: `base:${key}`, kind: "base", key, name, rarity, hat });
for (const t of THEMES)
  for (const ck of CARD_KEYS) {
    const [s, rank] = ck.split(":"), suit = +s, id = `card:${t.key}:${ck}`;
    ITEMS.set(id, { id, kind: "card", key: t.key, theme: t.key, suit, rank, ck, rarity: RANK_RARITY[rank], name: t.cards?.[ck] ?? `${t.name} ${rank}${SUIT_SYMS[suit]}` });
  }
export const cardId = (theme, ck) => `card:${theme}:${ck}`;

export const partsOf = (slot) => PARTS[slot].map(([key]) => ITEMS.get(`${slot}:${key}`));
export const bases = () => BASES.map(([key]) => ITEMS.get(`base:${key}`));
export const isFree = (id) => ITEMS.get(id)?.rarity === "free";
export const owns = (owned, id) => isFree(id) || owned.has(id);

// What a new custom bust starts as; and the look everyone has until they pick one (the plain white bust).
export const CUSTOM_START = { skin: "light", eyes: "dots", mouth: "smile", face: "none", hair: "short", hairColor: "brown", outfit: "bluetee", hat: "none", glasses: "none" };
export const DEFAULT_LOOK = { base: "plain", ...CUSTOM_START };

// Anything unknown or not owned falls back to the default for that slot. Always returns a full look.
export function cleanLook(look, owned = new Set()) {
  const l = look && typeof look === "object" ? look : {};
  const out = { base: typeof l.base === "string" && ITEMS.has(`base:${l.base}`) && owns(owned, `base:${l.base}`) ? l.base : "plain" };
  for (const slot of SLOTS) {
    const k = l[slot];
    out[slot] = typeof k === "string" && ITEMS.has(`${slot}:${k}`) && owns(owned, `${slot}:${k}`) ? k : CUSTOM_START[slot];
  }
  return out;
}
// A full cards map: each key keeps its theme only if you own that card; anything else (unknown keys, the old
// { 0..3: theme } per-suit shape, cards you don't own) is dropped back to the classic face.
export function cleanCards(cards, owned = new Set()) {
  const c = cards && typeof cards === "object" ? cards : {};
  return Object.fromEntries(CARD_KEYS.map((k) => [k, typeof c[k] === "string" && ITEMS.has(cardId(c[k], k)) && owned.has(cardId(c[k], k)) ? c[k] : null]));
}
// Whether a look shows a hat: not on a premade skin that already wears one.
export const hatAllowed = (look) => ITEMS.get(`base:${look.base}`)?.hat !== false;
// How much of a theme you own: { have, total }.
export function themeProgress(owned, theme) {
  const have = CARD_KEYS.filter((k) => owned.has(cardId(theme, k))).length;
  return { have, total: CARD_KEYS.length };
}

// ---- crates and card packs ----
// win: first place in a finished match, a crate of avatar items (parts and skins). pack: second place, a card pack
// of PACK_SIZE face cards. Each pull picks a rarity by the odds (percent), then an item of it you don't have.
// Tune here: the numbers are shown on the Crates tab as they are.
export const PACK_SIZE = 3;
const ODDS = { common: 30, rare: 42, epic: 21, legendary: 7 };
export const CRATES = {
  win: { name: "Winner's crate", holds: "avatar", size: 1, odds: ODDS },
  pack: { name: "Card pack", holds: "cards", size: PACK_SIZE, odds: ODDS },
};
// A real tier name (not "constructor" or anything else off Object.prototype).
export const isTier = (tier) => typeof tier === "string" && Object.hasOwn(CRATES, tier);
// What each can hold: every item that isn't free.
export const AVATAR_LOOT = [...ITEMS.values()].filter((it) => it.rarity !== "free" && it.kind !== "card");
export const CARD_LOOT = [...ITEMS.values()].filter((it) => it.kind === "card");
export const LOOT = [...AVATAR_LOOT, ...CARD_LOOT];
export const lootOf = (tier) => (CRATES[tier].holds === "cards" ? CARD_LOOT : AVATAR_LOOT);

const pickRarity = (odds, rand) => {
  let x = rand() * 100;
  for (const r of RARITIES) { if (x < odds[r]) return r; x -= odds[r]; }
  return "common";
};
// Open one crate or pack: a list of item ids, at most its size, never one you own and never the same one twice.
// A rarity you have all of moves to the next one down, then up; near a full collection you get what's left, and
// [] once you own everything it can hold.
export function rollCrate(tier, owned, rand = Math.random) {
  if (!isTier(tier)) return [];
  const { odds, size } = CRATES[tier], loot = lootOf(tier), got = [];
  for (let n = 0; n < size; n++) {
    const i = RARITIES.indexOf(pickRarity(odds, rand));
    const order = [...RARITIES.slice(0, i + 1).reverse(), ...RARITIES.slice(i + 1)];
    let hit = null;
    for (const r of order) {
      const pool = loot.filter((it) => it.rarity === r && !owned.has(it.id) && !got.includes(it.id));
      if (pool.length) { hit = pool[Math.floor(rand() * pool.length)].id; break; }
    }
    if (!hit) break;
    got.push(hit);
  }
  return got;
}
// Whether a crate or pack would give you anything (false: you own all it can hold).
export const canGive = (tier, owned) => isTier(tier) && lootOf(tier).some((it) => !owned.has(it.id));
// Filler for the crate's opening reel: random items at the crate's odds (owned or not; it is only the show).
export function reelItems(tier, n, rand = Math.random) {
  const loot = lootOf(tier);
  return Array.from({ length: n }, () => {
    const rarity = pickRarity(CRATES[tier].odds, rand);
    const pool = loot.filter((it) => it.rarity === rarity);
    return (pool.length ? pool : loot)[Math.floor(rand() * (pool.length || loot.length))].id;
  });
}
