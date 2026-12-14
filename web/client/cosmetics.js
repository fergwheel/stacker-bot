// Cosmetics catalog: every avatar part, premade skin and face-card set, their rarity, what is free, and how a crate
// rolls. Data only, no drawing (avatars.js and card-art.js draw). Shared: the server imports it to check looks and
// roll crates, so a crate's result and what you may wear are decided there.
//
// Item ids: "<slot>:<key>" for a part (e.g. "hat:crown"), "base:<key>" for a premade skin, "bg:<key>" for a
// background, "emote:<token>" for a picture emote, and deck pieces. A deck
// theme is worn on the whole deck, and only once you hold every piece; how many pieces depends on its rarity:
//   common     1 piece   "deck:<theme>"
//   rare, epic 4 pieces  "deck:<theme>:<suit>"     (suits 0-3 are ♠ ♣ ♦ ♥ as in engine/cards.js)
//   legendary  13 pieces "deck:<theme>:r<rank>"    (ranks 0-12 are 3 … 10 J Q K A 2)
// A deck piece you already hold turns into fragments; fragments craft a missing piece.
//
// A look is { base, skin, eyes, mouth, face, hair, hairColor, outfit, hat, glasses }. base "custom" builds the bust
// from the parts; any other base is a premade skin, and of the parts only hat and glasses apply (no hat on a skin
// that already wears one). Cards are { 0: theme | null, 1: …, 2: …, 3: … }: one theme on all four suits, or none.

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
    ["long", "Long", "free"], ["buzz", "Buzz", "common"], ["bun", "Bun", "rare"], ["mohawk", "Mohawk", "rare"], ["afro", "Afro", "rare"], ["pigtails", "Pigtails", "rare"], ["spiky", "Spiky", "epic"], ["flame", "Flame", "legendary"]],
  hairColor: [["black", "Black", "free"], ["brown", "Brown", "free"], ["blonde", "Blonde", "free"], ["ginger", "Ginger", "free"], ["grey", "Grey", "free"],
    ["pink", "Pink", "rare"], ["blue", "Blue", "rare"], ["green", "Green", "rare"], ["violet", "Violet", "epic"]],
  outfit: [["plain", "Plain", "free"], ["redtee", "Red tee", "free"], ["bluetee", "Blue tee", "free"], ["hoodie", "Hoodie", "free"],
    ["stripes", "Sailor", "common"], ["overalls", "Overalls", "common"], ["hawaiian", "Hawaiian", "rare"], ["jersey", "Jersey", "rare"], ["suit", "Suit", "rare"], ["labcoat", "Lab coat", "epic"], ["tux", "Tuxedo", "epic"], ["armor", "Armor", "epic"], ["floatie", "Pool floatie", "epic"], ["robe", "Royal robe", "legendary"]],
  hat: [["none", "None", "free"],
    ["beanie", "Beanie", "common"], ["cap", "Cap", "common"], ["backcap", "Backwards cap", "common"], ["party", "Party hat", "common"], ["chef", "Chef", "rare"], ["cowboy", "Cowboy", "rare"], ["tophat", "Top hat", "rare"], ["propeller", "Propeller", "rare"], ["tricorn", "Tricorn", "epic"], ["horns", "Horns", "epic"], ["halo", "Halo", "epic"], ["crown", "Crown", "legendary"], ["frostcrown", "Frost crown", "legendary"]],
  glasses: [["none", "None", "free"],
    ["round", "Round", "common"], ["shades", "Shades", "common"], ["eyepatch", "Eye patch", "rare"], ["goggles", "Goggles", "rare"], ["3d", "3D glasses", "rare"], ["starry", "Star shades", "epic"], ["monocle", "Monocle", "epic"], ["pixel", "Pixel shades", "legendary"]],
};

// Premade skins: [key, name, rarity, hat?]. hat false: it already wears one, so the hat slot is off.
const BASES = [["plain", "Default", "free", true], ["plainlong", "Default (long hair)", "free", true], ["custom", "Your own", "free", true],
  ["frog", "Frog", "rare", true], ["cat", "Cat", "rare", true], ["duck", "Duck", "rare", true], ["ghost", "Ghost", "rare", true], ["doctor", "Doctor", "rare", true],
  ["zombie", "Zombie", "epic", true], ["skeleton", "Skeleton", "epic", true], ["alien", "Alien", "epic", true], ["shark", "Shark", "epic", true], ["cowboy", "Cowboy", "epic", false], ["wizard", "Wizard", "epic", false], ["princess", "Princess", "epic", false], ["witch", "Witch", "epic", false],
  ["vampire", "Vampire", "legendary", true], ["robot", "Robot", "legendary", true], ["athena", "Athena", "legendary", false]];

// Face-card sets: [key, name, rarity, blurb]. The pieces per theme depend on its rarity (top of this file).
export const THEMES = [["garden", "Garden", "common", "Gnomes, a bee queen and a sunflower ace"], ["pirates", "Pirates", "rare", "Deckhands, a captain and a kraken"], ["jungle", "Jungle", "rare", "Monkeys, a parrot queen and a lion king"],
  ["spooky", "Spooky", "epic", "Zombies, witches and a vampire"], ["space", "Space", "epic", "Astronauts, aliens and a rocket"], ["royal", "Neon court", "legendary", "A glowing court and a jackpot two"]];
export const SUIT_NAMES = ["Spades", "Clubs", "Diamonds", "Hearts"];
export const SUIT_SYMS = ["♠", "♣", "♦", "♥"];
export const RANK_NAMES = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];

// Backgrounds: whole scenes (client/skins.css). The host's background is the table's, for everyone there.
// [key, name, rarity]; "patio" is the default (no data-skin attribute).
export const BACKGROUNDS = [["patio", "Patio", "free"], ["notebook", "Notebook", "common"], ["beach", "Beach Sunset", "rare"], ["alpine", "Alpine", "rare"], ["rooftop", "Rooftop", "epic"]];
// Emotes: [token, name, rarity]. The token is what goes on the wire: a picture (client/emote.js CUSTOM draws it) or
// a phrase (client/emote.js PHRASES). Typed emoji and messages are not items: always free.
export const EMOTES = [["Keep it calm", "Keep it calm", "free"], ["Lay it down", "Lay it down", "free"], ["not calm enough", "not calm enough", "free"],
  ["beech", "beech", "common"], ["chajo", "chajo", "common"], ["cyp", "cyp", "common"], ["water", "water", "common"], ["nudie watch", "nudie watch", "rare"],
  ["drop-sack", "Drop sack", "rare"]];
// TODO: more picture emotes (Mic drop, Salty and Big brain were cut; new ones to come).

// Kept from before the Locker: what was free to everyone before it (the four scenes, the phrases, Drop sack) stays
// with every account named by the end of server season KEEP_SEASON (shown as Season 1). Anyone after unlocks them.
export const KEEP_SEASON = 2;
export const KEPT = new Set(["bg:notebook", "bg:beach", "bg:alpine", "bg:rooftop",
  "emote:beech", "emote:chajo", "emote:cyp", "emote:water", "emote:nudie watch", "emote:drop-sack"]);

// Season-pass items: only from that season's pass, never from a crate. id → season ("YYYY-MM").
export const EXCLUSIVE = { "hat:frostcrown": "2026-12" };

// id → { id, kind: "part" | "base" | "deck" | "bg" | "emote", slot?, key, name, rarity, exclusive? }
export const ITEMS = new Map();
for (const [slot, list] of Object.entries(PARTS)) for (const [key, name, rarity] of list) ITEMS.set(`${slot}:${key}`, { id: `${slot}:${key}`, kind: "part", slot, key, name, rarity });
for (const [key, name, rarity, hat] of BASES) ITEMS.set(`base:${key}`, { id: `base:${key}`, kind: "base", key, name, rarity, hat });
for (const [key, name, rarity, blurb] of THEMES) for (const it of deckPieces(key, name, rarity)) ITEMS.set(it.id, { ...it, kind: "deck", key, rarity, blurb });
for (const [key, name, rarity] of BACKGROUNDS) ITEMS.set(`bg:${key}`, { id: `bg:${key}`, kind: "bg", key, name, rarity });
for (const [key, name, rarity] of EMOTES) ITEMS.set(`emote:${key}`, { id: `emote:${key}`, kind: "emote", key, name, rarity });
for (const [id, season] of Object.entries(EXCLUSIVE)) ITEMS.get(id).exclusive = season;

// The pieces of one deck theme, by its rarity (see the top of this file).
function deckPieces(key, name, rarity) {
  if (rarity === "common") return [{ id: `deck:${key}`, name }];
  if (rarity === "legendary") return RANK_NAMES.map((r, i) => ({ id: `deck:${key}:r${i}`, rank: i, name: `${name} ${r}` }));
  return SUIT_SYMS.map((sym, s) => ({ id: `deck:${key}:${s}`, suit: s, name: `${name} ${sym}` }));
}
export const piecesOf = (theme) => [...ITEMS.values()].filter((it) => it.kind === "deck" && it.key === theme);
export const deckComplete = (owned, theme) => { const p = piecesOf(theme); return p.length > 0 && p.every((it) => owned.has(it.id)); };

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
// The whole deck wears one theme: the first complete deck named in cards goes on all four suits, else none.
export function cleanCards(cards, owned = new Set()) {
  const c = cards && typeof cards === "object" ? cards : {};
  const theme = [0, 1, 2, 3].map((s) => c[s]).find((t) => typeof t === "string" && deckComplete(owned, t)) ?? null;
  return { 0: theme, 1: theme, 2: theme, 3: theme };
}
// The background worn: an owned one, else the default.
export const cleanBg = (bg, owned = new Set()) => (typeof bg === "string" && ITEMS.has(`bg:${bg}`) && owns(owned, `bg:${bg}`) ? bg : "patio");
// Whether a look shows a hat: not on a premade skin that already wears one.
export const hatAllowed = (look) => ITEMS.get(`base:${look.base}`)?.hat !== false;

// ---- crates ----
// Four qualities. Winning a match, and the first Locker visit each day, give a crate of a quality rolled by DROP_ODDS;
// the season pass gives more. Weights
// by rarity, in percent, shown to players as is.
export const CRATES = {
  common: { name: "Common crate", odds: { common: 70, rare: 24, epic: 5, legendary: 1 } },
  rare: { name: "Rare crate", odds: { common: 40, rare: 42, epic: 15, legendary: 3 } },
  epic: { name: "Epic crate", odds: { common: 15, rare: 45, epic: 32, legendary: 8 } },
  legendary: { name: "Legendary crate", odds: { common: 0, rare: 30, epic: 45, legendary: 25 } },
};
// An earned crate's quality (match win, daily crate), in percent.
export const DROP_ODDS = { common: 80, rare: 15, epic: 4, legendary: 1 };
const pick = (odds, rand) => { let x = rand() * 100; for (const r of RARITIES) { if (x < odds[r]) return r; x -= odds[r]; } return "common"; };
export const rollDrop = (rand = Math.random) => pick(DROP_ODDS, rand);
// Crate tiers from before the four qualities (PR 6): replayed as Common crates.
export const OLD_TIERS = { win: "common", second: "common" };
// Everything a crate can hold: every item that isn't free or a season-pass exclusive.
export const LOOT = [...ITEMS.values()].filter((it) => it.rarity !== "free" && !it.exclusive);

// Fragments: a deck piece (or pass item) you already hold gives FRAGMENTS[rarity]; crafting a missing deck piece
// costs CRAFT_COST[rarity], four duplicates' worth.
export const FRAGMENTS = { common: 5, rare: 10, epic: 25, legendary: 60 };
export const CRAFT_COST = { common: 20, rare: 40, epic: 100, legendary: 240 };

// Roll one item for a crate: pick a rarity by the odds, then an item of it. Deck pieces can come again (a repeat
// turns into fragments); anything else only if you don't have it. A rarity with nothing left moves to the next one
// down, then up. null only when nothing is left at all.
export function rollCrate(tier, owned, rand = Math.random) {
  const odds = CRATES[tier]?.odds;
  if (!odds) return null;
  const rarity = pick(odds, rand);
  const i = RARITIES.indexOf(rarity);
  const order = [...RARITIES.slice(0, i + 1).reverse(), ...RARITIES.slice(i + 1)];
  for (const r of order) {
    const pool = LOOT.filter((it) => it.rarity === r && (it.kind === "deck" || !owned.has(it.id)));
    if (pool.length) return pool[Math.floor(rand() * pool.length)].id;
  }
  return null;
}
// Filler for the opening reel: random items at the crate's odds (owned or not; it is only the show).
export function reelItems(tier, n, rand = Math.random) {
  const odds = CRATES[tier].odds;
  return Array.from({ length: n }, () => {
    const rarity = pick(odds, rand);
    const pool = LOOT.filter((it) => it.rarity === rarity);
    return pool[Math.floor(rand() * pool.length)].id;
  });
}

// ---- season pass ----
// Seasons are calendar months in Pacific time, "YYYY-MM"; the same month is the leaderboard season. XP comes from
// play: XP.hand per hand played, XP.place[i] for finishing a match in place i (1st first), XP.firstWin for the first
// match won each day. Every XP_PER_TIER XP reaches the next tier; each tier holds one reward to claim. Past the last
// tier, every XP_PER_TIER * 2 XP gives a Common crate until the season ends.
export const XP = { hand: 10, place: [40, 20, 10], firstWin: 100 };
export const XP_PER_TIER = 250;
const TZ = "America/Los_Angeles";
export const dayOf = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ }); // "YYYY-MM-DD"
export const seasonOf = (t) => dayOf(t).slice(0, 7);
// When the season holding time t ends: midnight Pacific on the 1st of the next month.
export function seasonEndAfter(t) {
  const [y, m] = seasonOf(t).split("-").map(Number);
  // Midnight Pacific is 08:00 UTC in winter (PST) and 07:00 in summer (PDT); take the one that is the 1st locally.
  for (const h of [7, 8]) { const c = Date.UTC(y, m, 1, h); if (dayOf(c).endsWith("-01") && !dayOf(c - 1).endsWith("-01")) return c; }
  return Date.UTC(y, m, 1, 8);
}

// Each season's track, tier 1 first: { crate: quality } or { item: id }. A month with no entry gets the plain
// crates-only track.
export const PASSES = {
  "2026-12": { name: "December", tiers: [
    { crate: "common" }, { item: "hat:party" }, { item: "mouth:smirk" }, { crate: "rare" }, { item: "base:ghost" },
    { item: "outfit:hawaiian" }, { crate: "common" }, { item: "hat:tophat" }, { crate: "rare" }, { item: "base:alien" },
    { item: "eyes:hearts" }, { crate: "epic" }, { item: "glasses:monocle" }, { crate: "legendary" }, { item: "hat:frostcrown" },
  ] },
};
const PLAIN_TRACK = Array.from({ length: 30 }, (_, i) => ({ crate: (i + 1) % 10 === 0 ? "epic" : (i + 1) % 3 === 0 ? "rare" : "common" }));
export function passFor(season) {
  const p = PASSES[season];
  if (p) return p;
  const month = new Date(`${season}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  return { name: month, tiers: PLAIN_TRACK };
}
// Tier n's reward and the XP it needs; past the track, the repeating Common crate. null for n < 1.
export function tierOf(season, n) {
  const { tiers } = passFor(season);
  if (!Number.isInteger(n) || n < 1) return null;
  if (n <= tiers.length) return { ...tiers[n - 1], xp: n * XP_PER_TIER };
  return { crate: "common", xp: tiers.length * XP_PER_TIER + (n - tiers.length) * XP_PER_TIER * 2 };
}
