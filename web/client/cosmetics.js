// Cosmetics catalog: every avatar part, premade skin and face-card set, their rarity, what is free, and how a crate
// rolls. Data only, no drawing (avatars.js and card-art.js draw). Shared: the server imports it to check looks and
// roll crates, so a crate's result and what you may wear are decided there.
//
// Item ids: "<slot>:<key>" for a part (e.g. "hat:crown"), "base:<key>" for a premade skin, "deck:<theme>:<suit>" for
// a face-card set (J, Q, K, A and 2 of one suit; suits 0-3 are ♠ ♣ ♦ ♥ as in engine/cards.js).
//
// A look is { base, skin, eyes, mouth, face, hair, hairColor, outfit, hat, glasses }. base "custom" builds the bust
// from the parts; any other base is a premade skin, and of the parts only hat and glasses apply (no hat on a skin
// that already wears one). Cards are { 0: theme | null, 1: …, 2: …, 3: … }: the set each suit is drawn with.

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

// Face-card sets: [key, name, rarity, blurb]. Each theme comes as four items, one per suit.
export const THEMES = [["pirates", "Pirates", "rare", "Deckhands, a captain and a kraken"], ["jungle", "Jungle", "rare", "Monkeys, a parrot queen and a lion king"],
  ["spooky", "Spooky", "epic", "Zombies, witches and a vampire"], ["space", "Space", "epic", "Astronauts, aliens and a rocket"], ["royal", "Neon court", "legendary", "A glowing court and a jackpot two"]];
export const SUIT_NAMES = ["Spades", "Clubs", "Diamonds", "Hearts"];
export const SUIT_SYMS = ["♠", "♣", "♦", "♥"];

// id → { id, kind: "part" | "base" | "deck", slot?, key, name, rarity }
export const ITEMS = new Map();
for (const [slot, list] of Object.entries(PARTS)) for (const [key, name, rarity] of list) ITEMS.set(`${slot}:${key}`, { id: `${slot}:${key}`, kind: "part", slot, key, name, rarity });
for (const [key, name, rarity, hat] of BASES) ITEMS.set(`base:${key}`, { id: `base:${key}`, kind: "base", key, name, rarity, hat });
for (const [key, name, rarity, blurb] of THEMES)
  for (let s = 0; s < 4; s++) ITEMS.set(`deck:${key}:${s}`, { id: `deck:${key}:${s}`, kind: "deck", key, suit: s, name: `${name} ${SUIT_SYMS[s]}`, rarity, blurb });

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
export function cleanCards(cards, owned = new Set()) {
  const c = cards && typeof cards === "object" ? cards : {};
  return Object.fromEntries([0, 1, 2, 3].map((s) => [s, typeof c[s] === "string" && owns(owned, `deck:${c[s]}:${s}`) ? c[s] : null]));
}
// Whether a look shows a hat: not on a premade skin that already wears one.
export const hatAllowed = (look) => ITEMS.get(`base:${look.base}`)?.hat !== false;

// ---- crates ----
// win: first place in a finished match. second: second place. Weights by rarity, in percent.
export const CRATES = {
  win: { name: "Winner's crate", odds: { common: 30, rare: 42, epic: 21, legendary: 7 } },
  second: { name: "Runner-up crate", odds: { common: 60, rare: 30, epic: 8.5, legendary: 1.5 } },
};
// Everything a crate can hold: every item that isn't free.
export const LOOT = [...ITEMS.values()].filter((it) => it.rarity !== "free");

// Roll one item for a crate: pick a rarity by the odds, then an item of it you don't have. A rarity you have
// all of moves to the next one down, then up. null only when you own everything.
export function rollCrate(tier, owned, rand = Math.random) {
  const odds = CRATES[tier]?.odds;
  if (!odds) return null;
  let x = rand() * 100, rarity = "common";
  for (const r of RARITIES) { if (x < odds[r]) { rarity = r; break; } x -= odds[r]; }
  const i = RARITIES.indexOf(rarity);
  const order = [...RARITIES.slice(0, i + 1).reverse(), ...RARITIES.slice(i + 1)];
  for (const r of order) {
    const pool = LOOT.filter((it) => it.rarity === r && !owned.has(it.id));
    if (pool.length) return pool[Math.floor(rand() * pool.length)].id;
  }
  return null;
}
// Filler for the opening reel: random items at the crate's odds (owned or not; it is only the show).
export function reelItems(tier, n, rand = Math.random) {
  const odds = CRATES[tier].odds;
  return Array.from({ length: n }, () => {
    let x = rand() * 100, rarity = "common";
    for (const r of RARITIES) { if (x < odds[r]) { rarity = r; break; } x -= odds[r]; }
    const pool = LOOT.filter((it) => it.rarity === rarity);
    return pool[Math.floor(rand() * pool.length)].id;
  });
}
