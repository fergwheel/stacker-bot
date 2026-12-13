// Avatars (camera views, profile, locker): busts on a 64×64 grid. A seat shows its player's look (sent by the server,
// see cosmetics.js); with none, the plain white default; bots are the robot. Pure and shared, like render.js.
//
// A look's base is either "custom" (built from parts: skin, eyes, mouth, face, hair, outfit, hat, glasses, all drawn
// for the standard head, a circle at 32,29 r14) or a premade skin from AVATARS, which still takes a hat and glasses:
// those are moved and scaled onto the skin's own head (ANCHOR).
import { DEFAULT_LOOK, hatAllowed } from "./cosmetics.js";

const INK = "#2e2c33"; // soft charcoal, never black
const O = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const O1 = `stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`;
const BODY = "M8 64C8 51 18 45 32 45S56 51 56 64Z";
const body = (fill, extra = "") => `<path d="${BODY}" fill="${fill}" ${O}/>${extra}`;
const cheeks = (y, l = 18, r = 46) => `<circle cx="${l}" cy="${y}" r="2.6" fill="#f28b9b" opacity=".65"/><circle cx="${r}" cy="${y}" r="2.6" fill="#f28b9b" opacity=".65"/>`;
const line = (d, w = 1.6, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const star = (x, y, r, fill) => {
  const p = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.45 : r; return `${(x + d * Math.cos(a)).toFixed(2)} ${(y + d * Math.sin(a)).toFixed(2)}`; });
  return `<path d="M${p.join("L")}Z" fill="${fill}"/>`;
};
const heart = (x, y, s, fill) => `<path d="M${x} ${y + s * 0.9}C${x - s * 1.6} ${y - s * 0.1} ${x - s * 0.9} ${y - s * 1.3} ${x} ${y - s * 0.4}C${x + s * 0.9} ${y - s * 1.3} ${x + s * 1.6} ${y - s * 0.1} ${x} ${y + s * 0.9}Z" fill="${fill}"/>`;

// ---------- parts (custom base) ----------
export const SKIN = { porcelain: "#fbfbfa", light: "#f6d7bf", tan: "#e8b48a", golden: "#d9a066", brown: "#a86b43", deep: "#6e4429", lime: "#9ad46e", sky: "#8ccbf0", lilac: "#c7aaf0", undead: "#9fb58f", gilded: "#f2c94c" };
export const HAIR = { black: "#3a2e2a", brown: "#6b4226", blonde: "#e6bd57", ginger: "#c8642d", grey: "#b9b6b0", pink: "#ff8fc2", blue: "#4f8ff0", green: "#4fbf6a", violet: "#8a5cf0" };
const L = 26.5, R = 37.5, EY = 30; // eye centres

const EYES = {
  none: () => "",
  dots: () => `<circle cx="${L}" cy="${EY}" r="1.9" fill="${INK}"/><circle cx="${R}" cy="${EY}" r="1.9" fill="${INK}"/>`,
  happy: () => line(`M24.3 31q2.2-2.8 4.4 0M35.3 31q2.2-2.8 4.4 0`, 1.7),
  wide: () => `<circle cx="${L}" cy="${EY}" r="3.3" fill="#fff" ${O1}/><circle cx="${R}" cy="${EY}" r="3.3" fill="#fff" ${O1}/><circle cx="${L + 0.4}" cy="${EY + 0.4}" r="1.6" fill="${INK}"/><circle cx="${R + 0.4}" cy="${EY + 0.4}" r="1.6" fill="${INK}"/>`,
  sleepy: () => line(`M24 30h5M35 30h5`, 1.7) + line(`M24.6 30q1.9 2 3.8 0M35.6 30q1.9 2 3.8 0`, 1.2),
  wink: () => `<circle cx="${L}" cy="${EY}" r="1.9" fill="${INK}"/>` + line(`M35.3 31q2.2-2.8 4.4 0`, 1.7),
  angry: () => `<circle cx="${L}" cy="${EY + 0.6}" r="1.8" fill="${INK}"/><circle cx="${R}" cy="${EY + 0.6}" r="1.8" fill="${INK}"/>` + line(`M23.3 26.2l5.6 2.2M40.7 26.2l-5.6 2.2`, 1.8),
  dizzy: () => line(`M24.5 28l4 4M28.5 28l-4 4M35.5 28l4 4M39.5 28l-4 4`, 1.5),
  hearts: () => heart(L, EY, 2.6, "#e0483f") + heart(R, EY, 2.6, "#e0483f"),
  stars: () => star(L, EY, 3.3, "#ffc531") + star(R, EY, 3.3, "#ffc531"),
  laser: () => `<circle cx="${L}" cy="${EY}" r="4.4" fill="#ff3b3b" opacity=".35"/><circle cx="${R}" cy="${EY}" r="4.4" fill="#ff3b3b" opacity=".35"/><circle cx="${L}" cy="${EY}" r="2.2" fill="#ff3b3b"/><circle cx="${R}" cy="${EY}" r="2.2" fill="#ff3b3b"/><circle cx="${L}" cy="${EY}" r=".9" fill="#fff"/><circle cx="${R}" cy="${EY}" r=".9" fill="#fff"/>`,
};
const MOUTH = {
  none: () => "",
  smile: () => line(`M28 36q4 3.6 8 0`, 1.7),
  flat: () => line(`M28.6 37.2h6.8`, 1.7),
  grin: () => `<path d="M27.3 35.4h9.4q-.6 5.4-4.7 5.4t-4.7-5.4z" fill="${INK}" ${O1}/><path d="M29.3 39.2q2.7-1.6 5.4 0q-1.1 1.6-2.7 1.6t-2.7-1.6z" fill="#e0607e"/>`,
  o: () => `<ellipse cx="32" cy="37.4" rx="1.9" ry="2.4" fill="${INK}"/>`,
  smirk: () => line(`M28.8 37.6q4 1.2 7.2-2.2`, 1.7),
  frown: () => line(`M28 38.8q4-3.2 8 0`, 1.7),
  tongue: () => `<path d="M30.5 37.6q1.5 3.4 3 0" fill="#e0607e" ${O1}/>` + line(`M28 36q4 3 8 0`, 1.7),
  teeth: () => `<path d="M26.8 35.2h10.4q-.8 5-5.2 5t-5.2-5z" fill="#fff" ${O1}/>` + line(`M27.4 37.2h9.2M30 35.4v4.4M32 35.4v4.8M34 35.4v4.4`, 0.8),
  fangs: () => line(`M27.6 35.6q4.4 3 8.8 0`, 1.7) + `<path d="M29 36.6l1 2.6 1-2.1zM35 36.6l-1 2.6-1-2.1z" fill="#fff" ${O1}/>`,
};
// Face extras sit under the eyes; beard and mustache use the hair color.
const FACE = {
  none: () => "",
  blush: () => cheeks(34, 21.5, 42.5),
  freckles: () => [[21, 32.5], [23, 34], [20.6, 35], [43, 32.5], [41, 34], [43.4, 35]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".75" fill="#a8643c" opacity=".8"/>`).join(""),
  bandaid: () => `<g transform="rotate(-25 41 34.5)"><rect x="37" y="32.6" width="8" height="3.8" rx="1.6" fill="#f0c48e" ${O1}/><path d="M40.3 33.3v2.4M41.7 33.3v2.4" stroke="#c99a62" stroke-width=".7"/></g>`,
  mustache: (h) => `<path d="M25.6 35.3q3.2-3 6.4-.4q3.2-2.6 6.4.4q-3.4 2.4-6.4.6q-3 1.8-6.4-.6z" fill="${h}" ${O1}/>`,
  beard: (h) => `<path d="M18.2 30.5Q19 43.5 32 43.6Q45 43.5 45.8 30.5Q44 37 40 38Q37 34.6 32 34.6T24 38Q20 37 18.2 30.5Z" fill="${h}" ${O1}/>`,
  scar: () => line(`M22.5 24.5l7 10`, 1.4, "#b85a4a") + line(`M24 27.5l2-1.3M25.5 29.7l2-1.3M27 31.9l2-1.3`, 0.9, "#b85a4a"),
  paint: () => `<path d="M21.5 33.5h7.5M35 33.5h7.5" stroke="#3f7fd6" stroke-width="2" stroke-linecap="round"/><path d="M22.5 36h5.5M36 36h5.5" stroke="#e0483f" stroke-width="1.6" stroke-linecap="round"/>`,
};
// Hair: [behind the head, in front of it].
const CAP = "M18 28C18 15 26 13 32 14C39 13 46 16 46 28C43 22 37 20 32 21C27 20 21 23 18 28Z";
const HAIRS = {
  none: () => ["", ""],
  short: (h) => ["", `<path d="${CAP}" fill="${h}" ${O}/>`],
  part: (h) => ["", `<path d="M17.8 29C17 16 26 13 33 14C41 14 47 19 46.2 29C44 23 40 20.4 35.6 19.6C30.4 22.4 23.4 23.4 17.8 29Z" fill="${h}" ${O}/>`],
  long: (h) => [`<path d="M16.4 30C15 15 25 12.4 32 12.4S49 15 47.6 30L49 50Q32 53 15 50Z" fill="${h}" ${O}/>`, `<path d="${CAP}" fill="${h}" ${O}/>`],
  buzz: (h) => ["", `<path d="M18.6 26.4C20 16.4 27 15 32 15S44 16.4 45.4 26.4C41 21.6 37 20 32 20S23 21.6 18.6 26.4Z" fill="${h}" opacity=".8"/>`],
  bun: (h) => ["", `<circle cx="32" cy="11.5" r="5.4" fill="${h}" ${O}/><path d="${CAP}" fill="${h}" ${O}/>`],
  mohawk: (h) => ["", `<path d="M27.4 21.5L27 9.5L30 14.5L32 4.5L34 14.5L37 9.5L36.6 21.5Q32 19.6 27.4 21.5Z" fill="${h}" ${O}/>`],
  afro: (h) => [`<circle cx="32" cy="24" r="19.5" fill="${h}" ${O}/>`, `<path d="M18.6 27C19 18 25 15.4 32 15.4S45 18 45.4 27C42 22.6 37 21.4 32 21.4S22 22.6 18.6 27Z" fill="${h}"/>`],
  pigtails: (h) => [`<circle cx="14.6" cy="33" r="5.4" fill="${h}" ${O}/><circle cx="49.4" cy="33" r="5.4" fill="${h}" ${O}/>`, `<path d="${CAP}" fill="${h}" ${O}/>`],
  spiky: (h) => ["", `<path d="M17.4 28.4L14.4 17.6L20.6 19.2L21.4 10L27 15L32 6.4L36.6 15L42.6 10L43.4 19.2L49.6 17.6L46.6 28.4C42.4 22.4 37 20.4 32 21.2C27 20.4 21.6 22.4 17.4 28.4Z" fill="${h}" ${O}/>`],
  flame: () => ["", `<path d="M18 28C13.6 18 19.4 14 21 6C24 12 25.6 10 27 3.6C30 9 31.4 6 33 1C36 7 38.6 6 40.4 3C42 9 46.4 11 44.4 17C48 18 47.4 24 46 28C42 22 37 20 32 21C27 20 22 22 18 28Z" fill="#ff7a1a" ${O}/><path d="M22.6 20.6C22 15.4 24.6 14 25.6 10.4C27.2 13.4 28.6 12.2 29.6 8.6C31.4 12.4 33.4 11 34.4 8C35.6 12 38.2 12.4 37.6 15.6C40.4 16.2 41 18.6 40.6 20.4C37.4 18.6 34.6 18.2 32 18.6C28.6 18 25.4 18.8 22.6 20.6Z" fill="#ffd23f"/>`],
};
const OUTFIT = {
  plain: () => body("#fbfbfa"),
  redtee: () => body("#e0524a", line("M26 45.6q6 4.4 12 0", 2, "#f08a82")),
  bluetee: () => body("#4a78c8", line("M26 45.6q6 4.4 12 0", 2, "#7ea2e0")),
  hoodie: () => body("#8d939b", `<path d="M20 47.5Q32 56 44 47.5Q38 52 32 52.4T20 47.5Z" fill="#767c84"/>` + line("M28.5 51v7M35.5 51v7", 1.3, "#e8e6e1")),
  stripes: () => body("#f7f6f2", line("M14 51h36M10.4 56h43.2M8.6 61h46.8", 2.2, "#2f4a86") + `<path d="M26 45.6L32 51.5L38 45.6" fill="#2f4a86"/>`),
  overalls: () => body("#f0d34a", `<path d="M20 64V53h24v11Z" fill="#4c6fa8" ${O1}/>` + line("M21 53L18 46.5M43 53L46 46.5", 2.2, "#4c6fa8") + `<circle cx="22" cy="55" r="1.2" fill="#f0d34a"/><circle cx="42" cy="55" r="1.2" fill="#f0d34a"/>`),
  hawaiian: () => body("#2fb5a5", [[16, 55], [27, 59], [40, 54], [48, 60], [33, 51.5], [21, 62]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2.1" fill="${i % 2 ? "#ffd23f" : "#ff7ab8"}"/><circle cx="${x}" cy="${y}" r=".8" fill="#fff"/>`).join("") + `<path d="M26 45.4L32 52L38 45.4" fill="#fbfbfa" ${O1}/>`),
  jersey: () => body("#d6453d", `<path d="M25 45.6q7 6 14 0" fill="none" stroke="#fbfbfa" stroke-width="2.4"/><text x="32" y="62" text-anchor="middle" font-family="Big Shoulders Display, Impact, sans-serif" font-weight="900" font-size="10" fill="#fbfbfa">7</text>`),
  suit: () => body("#2f3a56", `<path d="M25 45.4L32 57L39 45.4Z" fill="#fbfbfa" ${O1}/><path d="M32 48l-1.6 2 1.6 8 1.6-8z" fill="#d6453d"/>` + line("M25 45.4L29.5 56M39 45.4L34.5 56", 1.2, "#1f2740")),
  labcoat: () => body("#f7f8fa", `<path d="M24 46L32 56L40 46Z" fill="#4fb3a6" ${O1}/>` + line("M24 46L29 64M40 46L35 64", 1.6, "#b9c2cc") + `<rect x="42" y="53" width="7" height="6" rx="1" fill="#fff" stroke="#b9c2cc" stroke-width="1.2"/>` + line("M45.5 54.3v3.4M43.8 56h3.4", 1.4, "#e0483f")),
  tux: () => body("#33333d", `<path d="M25 45.4L32 58L39 45.4Z" fill="#fbfbfa" ${O1}/><path d="M28.6 48.6l3.4 1.6 3.4-1.6v3.4l-3.4-1.6-3.4 1.6z" fill="#d6453d"/><circle cx="32" cy="54" r=".8" fill="${INK}"/><circle cx="32" cy="56.5" r=".8" fill="${INK}"/>`),
  armor: () => body("#a7b0bb", line("M14 54q18 6 36 0M10.6 60q21.4 6 42.8 0", 1.6, "#7d8792") + `<path d="M24 45.6q8 5 16 0" fill="none" stroke="#e2b443" stroke-width="2.4"/><circle cx="32" cy="55" r="2.6" fill="#e2b443" ${O1}/>`),
  robe: () => body("#6a3fb0", `<path d="M18 49Q32 58 46 49Q46 53 32 57Q18 53 18 49Z" fill="#fbfbfa" ${O1}/>` + [20, 25, 30, 35, 40, 44].map((x, i) => `<circle cx="${x}" cy="${51.5 + (i % 2) * 2}" r=".7" fill="${INK}"/>`).join("") + `<circle cx="32" cy="60" r="1.6" fill="#e2b443"/>`),
};
// Hats and glasses are drawn for the standard head; premade skins move them (accessories()).
const HAT = {
  none: () => "",
  beanie: () => `<path d="M17.6 24C17.6 12.6 25 9.6 32 9.6S46.4 12.6 46.4 24Z" fill="#d6453d" ${O}/><rect x="16.4" y="21" width="31.2" height="5.4" rx="2.4" fill="#b8352e" ${O}/><circle cx="32" cy="8.4" r="3" fill="#fbfbfa" ${O}/>`,
  cap: () => `<path d="M18 24C18 12.6 25 10.4 32 10.4S46 12.6 46 24Z" fill="#3f7fd6" ${O}/><ellipse cx="32" cy="24.2" rx="17.4" ry="3.4" fill="#2f63ad" ${O}/><circle cx="32" cy="10.6" r="1.6" fill="#2f63ad"/>`,
  backcap: () => `<path d="M18 24C18 12.6 25 10.4 32 10.4S46 12.6 46 24Z" fill="#4fae5c" ${O}/><path d="M24.6 23.6h14.8v-3.4h-14.8z" fill="#fbfbfa" opacity=".9"/><path d="M19.4 15.6L11 11.6l2.4 6.6z" fill="#3c8f48" ${O}/>`,
  party: () => `<path d="M23.4 19L32 .8L40.6 19Z" fill="#ff7ab8" ${O}/>` + line("M26.4 12.6l8.4 3M28.6 7.4l6.4 2.4", 2, "#ffd23f") + `<circle cx="32" cy="1.6" r="2.6" fill="#5ff0ff" ${O1}/>`,
  chef: () => `<path d="M20 19.6C14 14 19.6 5.4 25.6 8.6C27.6 2.6 36.4 2.6 38.4 8.6C44.4 5.4 50 14 44 19.6Z" fill="#fbfbfa" ${O}/><rect x="20" y="17.6" width="24" height="6.4" rx="1.4" fill="#fbfbfa" ${O}/>`,
  cowboy: () => `<ellipse cx="32" cy="21" rx="22" ry="4.5" fill="#8a5a2b" ${O}/><path d="M21 21C21 9 25 7 32 10C39 7 43 9 43 21Z" fill="#a06a35" ${O}/><path d="M22 18h20" stroke="#5a3818" stroke-width="3"/>`,
  tophat: () => `<rect x="22.6" y="1.6" width="18.8" height="18" rx="1.4" fill="#33333d" ${O}/><path d="M22.6 15h18.8" stroke="#d6453d" stroke-width="3"/><ellipse cx="32" cy="20" rx="14.6" ry="3" fill="#33333d" ${O}/>`,
  propeller: () => `<path d="M18.4 22.6C18.4 12.6 25 10.4 32 10.4S45.6 12.6 45.6 22.6Z" fill="#ffd23f" ${O}/><path d="M32 10.4C25 10.4 18.4 12.6 18.4 22.6H32Z" fill="#d6453d"/><path d="M32 10.4V22.6" stroke="#3f7fd6" stroke-width="3"/><path d="M18.4 22.6C18.4 12.6 25 10.4 32 10.4S45.6 12.6 45.6 22.6Z" fill="none" ${O}/>` + line("M32 10.4V6", 1.6) + `<ellipse cx="26" cy="5.4" rx="6" ry="1.8" fill="#4fae5c" ${O1}/><ellipse cx="38" cy="5.4" rx="6" ry="1.8" fill="#3f7fd6" ${O1}/><circle cx="32" cy="5.6" r="1.4" fill="${INK}"/>`,
  tricorn: () => `<path d="M12.6 22.6C17.6 11.6 25 7.4 32 7.4S46.4 11.6 51.4 22.6C44.6 18.4 38.6 19.6 32 21.6C25.4 19.6 19.4 18.4 12.6 22.6Z" fill="#3d2a22" ${O}/><path d="M15.6 20.4C22 16.6 27 17.6 32 19.4C37 17.6 42 16.6 48.4 20.4" fill="none" stroke="#e2b443" stroke-width="1.4"/><circle cx="32" cy="13.4" r="2.4" fill="#fbfbfa"/><path d="M30.2 16.6l3.6-2M33.8 16.6l-3.6-2" stroke="#fbfbfa" stroke-width="1"/>`,
  horns: () => `<path d="M21.6 18.4C18 15 17 10 19 6.4C20.4 10.4 23.4 12.6 26 14.4Z" fill="#d6453d" ${O}/><path d="M42.4 18.4C46 15 47 10 45 6.4C43.6 10.4 40.6 12.6 38 14.4Z" fill="#d6453d" ${O}/>`,
  halo: () => `<ellipse cx="32" cy="8" rx="11" ry="3.2" fill="none" stroke="#ffd23f" stroke-width="2.8"/><ellipse cx="32" cy="8" rx="11" ry="3.2" fill="none" stroke="#fff6c2" stroke-width="1" opacity=".8"/>`,
  crown: () => `<path d="M19.6 20.6L19.6 7.6L25.8 13.6L32 5L38.2 13.6L44.4 7.6L44.4 20.6Z" fill="#f2c94c" ${O}/><circle cx="32" cy="15.6" r="2" fill="#d6453d"/><circle cx="24.6" cy="16.6" r="1.4" fill="#3f7fd6"/><circle cx="39.4" cy="16.6" r="1.4" fill="#4fae5c"/>`,
};
const GLASSES = {
  none: () => "",
  round: () => `<circle cx="${L}" cy="${EY}" r="4.4" fill="#cfe6f5" fill-opacity=".35" ${O1}/><circle cx="${R}" cy="${EY}" r="4.4" fill="#cfe6f5" fill-opacity=".35" ${O1}/>` + line("M30.9 30h2.2M22.1 29.2l-3.6-1M41.9 29.2l3.6-1", 1.4),
  shades: () => `<path d="M20.4 27h11.2v3.6q-.6 4.2-5.6 4.2t-5.6-4.2Z" fill="#33333d" ${O1}/><path d="M32.4 27h11.2v3.6q-.6 4.2-5.6 4.2t-5.6-4.2Z" fill="#33333d" ${O1}/>` + line("M31.6 28h.8M20.4 27.6l-2-1M43.6 27.6l2-1", 1.4) + line("M22.4 28.8l2.4 0", 1, "#8d939b"),
  eyepatch: () => line("M18.6 24.4L45.6 33.6", 1.2) + `<ellipse cx="${R}" cy="${EY}" rx="4.2" ry="3.8" fill="#33333d" ${O1}/>`,
  goggles: () => `<path d="M18 30h28" stroke="#8a5a2b" stroke-width="3"/><circle cx="${L}" cy="${EY}" r="4.8" fill="#8ccbf0" ${O}/><circle cx="${R}" cy="${EY}" r="4.8" fill="#8ccbf0" ${O}/><circle cx="${L - 1.4}" cy="${EY - 1.4}" r="1.2" fill="#fff" opacity=".8"/><circle cx="${R - 1.4}" cy="${EY - 1.4}" r="1.2" fill="#fff" opacity=".8"/>`,
  "3d": () => `<rect x="19.8" y="26.6" width="25" height="7.2" rx="1.4" fill="#fbfbfa" ${O1}/><rect x="21.4" y="27.8" width="9.4" height="4.8" fill="#e0483f" opacity=".85"/><rect x="33.6" y="27.8" width="9.4" height="4.8" fill="#38c6d9" opacity=".85"/>`,
  starry: () => star(L, EY, 5.2, "#ff7ab8") + star(R, EY, 5.2, "#ff7ab8") + line("M30.6 30h2.8", 1.4),
  monocle: () => `<circle cx="${R}" cy="${EY}" r="4.4" fill="#cfe6f5" fill-opacity=".3" stroke="#e2b443" stroke-width="1.6"/>` + line("M40.6 33.4Q43 40 41 46", 0.9, "#e2b443"),
  pixel: () => `<path d="M18.6 26.6h27v2.2h-1.8v2.2h-2v2.2h-5.4v-2.2h-2v-2.2h-2.8v2.2h-2v2.2h-5.4v-2.2h-2v-2.2h-1.6z" fill="#2e2c33"/><path d="M22.2 28.8h1.6v1.6h-1.6zM35.4 28.8h1.6v1.6h-1.6z" fill="#fbfbfa"/>`,
};
export const PART_DRAW = { eyes: EYES, mouth: MOUTH, face: FACE, hair: HAIRS, outfit: OUTFIT, hat: HAT, glasses: GLASSES };

function customSvg(l) {
  const skin = SKIN[l.skin] ?? SKIN.light, h = HAIR[l.hairColor] ?? HAIR.brown;
  const [back, front] = (HAIRS[l.hair] ?? HAIRS.none)(h);
  const sheen = l.skin === "gilded" ? `<path d="M23 21q4-4 9-4.4" fill="none" stroke="#fff6c2" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>` : "";
  return back + (OUTFIT[l.outfit] ?? OUTFIT.plain)() + `<circle cx="32" cy="29" r="14" fill="${skin}" ${O}/>${sheen}` +
    (FACE[l.face] ?? FACE.none)(h) + (EYES[l.eyes] ?? EYES.none)() + (MOUTH[l.mouth] ?? MOUTH.none)() + front +
    (GLASSES[l.glasses] ?? GLASSES.none)() + (hatAllowed(l) ? (HAT[l.hat] ?? HAT.none)() : "");
}

// ---------- premade skins ----------
// [key, name, svg body]
export const AVATARS = [
  ["plain", "Default", `<path d="${BODY}" fill="#fbfbfa" ${O}/><circle cx="32" cy="29" r="14" fill="#fbfbfa" ${O}/>`],
  ["doctor", "Doctor", `<path d="${BODY}" fill="#f7f8fa" ${O}/><path d="M24 46L32 56L40 46Z" fill="#4fb3a6" ${O}/>
    <path d="M24 46L29 64M40 46L35 64" fill="none" stroke="#b9c2cc" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M25 47Q21 56 28 59.5M39 47Q43 55 36.5 59" fill="none" stroke="#3a3f48" stroke-width="2" stroke-linecap="round"/><circle cx="33" cy="60" r="2.6" fill="#c8ced6" stroke="#3a3f48" stroke-width="1.6"/>
    <rect x="42" y="53" width="7" height="6" rx="1" fill="#fff" stroke="#b9c2cc" stroke-width="1.2"/><path d="M45.5 54.3v3.4M43.8 56h3.4" stroke="#e0483f" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="32" cy="30" r="13" fill="#f2c29b" ${O}/>
    <path d="M19 28C19 15 27 13 32 14C38 13 45 16 45 28C42 22 37 20 32 21C27 20 22 23 19 28Z" fill="#6b4226" ${O}/>
    <circle cx="27" cy="31" r="1.8" fill="${INK}"/><circle cx="37" cy="31" r="1.8" fill="${INK}"/><path d="M27.5 36.5q4.5 3.5 9 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M20 23Q32 17 44 23" fill="none" stroke="#3a3f48" stroke-width="1.6"/><circle cx="32" cy="19.5" r="4.6" fill="#dfe6ee" ${O}/><circle cx="32" cy="19.5" r="1.7" fill="#9fb3c8"/>
    ${cheeks(34.5, 23, 41)}`],
  ["frog", "Frog", `${body("#4f9d4a")}<ellipse cx="32" cy="33" rx="20" ry="14" fill="#6cc463" ${O}/>
    <circle cx="22" cy="20" r="7" fill="#6cc463" ${O}/><circle cx="42" cy="20" r="7" fill="#6cc463" ${O}/>
    <circle cx="22" cy="20" r="4" fill="#fff"/><circle cx="42" cy="20" r="4" fill="#fff"/>
    <circle cx="23" cy="20.5" r="2" fill="${INK}"/><circle cx="43" cy="20.5" r="2" fill="${INK}"/>
    <path d="M20 35Q32 43 44 35" fill="none" ${O}/>${cheeks(36, 16, 48)}`],
  ["cat", "Cat", `${body("#e58a2e")}<path d="M14 13L19 31L29 22Z" fill="#f4a24a" ${O}/><path d="M50 13L45 31L35 22Z" fill="#f4a24a" ${O}/>
    <circle cx="32" cy="31" r="16" fill="#f4a24a" ${O}/><path d="M32 16v5M27 17l1 4M37 17l-1 4" stroke="#c96f1f" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="26" cy="29" rx="2.2" ry="3" fill="${INK}"/><ellipse cx="38" cy="29" rx="2.2" ry="3" fill="${INK}"/>
    <path d="M30 34h4l-2 2.5z" fill="#e0607e"/><path d="M32 36.5q-2 3-5 1.5M32 36.5q2 3 5 1.5" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M22 35h-9M22 37.5l-8 2M42 35h9M42 37.5l8 2" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>`],
  ["cowboy", "Cowboy", `${body("#4a78b5")}<path d="M22 45L32 56L42 45Z" fill="#d6453d" ${O}/>
    <circle cx="32" cy="31" r="13" fill="#f2c29b" ${O}/><circle cx="27" cy="31" r="1.8" fill="${INK}"/><circle cx="37" cy="31" r="1.8" fill="${INK}"/>
    <path d="M25 38q3.5-3 7-.5q3.5-2.5 7 .5q-3.5 2-7 0q-3.5 2-7 0z" fill="#7a4a24"/>
    <ellipse cx="32" cy="22" rx="22" ry="4.5" fill="#8a5a2b" ${O}/><path d="M21 22C21 10 25 8 32 11C39 8 43 10 43 22Z" fill="#a06a35" ${O}/>
    <path d="M22 19h20" stroke="#5a3818" stroke-width="3"/>`],
  ["alien", "Alien", `${body("#6b5fb5")}<path d="M24 16L19 6M40 16L45 6" fill="none" ${O}/>
    <circle cx="19" cy="6" r="3" fill="#ff7ab8" ${O}/><circle cx="45" cy="6" r="3" fill="#ff7ab8" ${O}/>
    <path d="M32 12C46 12 50 22 48 30C46 40 38 46 32 46C26 46 18 40 16 30C14 22 18 12 32 12Z" fill="#8ee0a4" ${O}/>
    <ellipse cx="25" cy="29" rx="5" ry="7" transform="rotate(-25 25 29)" fill="${INK}"/><ellipse cx="39" cy="29" rx="5" ry="7" transform="rotate(25 39 29)" fill="${INK}"/>
    <circle cx="23.5" cy="26.5" r="1.5" fill="#fff"/><circle cx="37.5" cy="26.5" r="1.5" fill="#fff"/>
    <path d="M29 40q3 2 6 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`],
  ["wizard", "Wizard", `${body("#5b3fa0")}<circle cx="32" cy="32" r="12" fill="#f2c29b" ${O}/>
    <circle cx="27.5" cy="31" r="1.7" fill="${INK}"/><circle cx="36.5" cy="31" r="1.7" fill="${INK}"/><circle cx="32" cy="35" r="2.2" fill="#e8a882"/>
    <path d="M21 35C21 50 28 56 32 58C36 56 43 50 43 35C40 39 36 40 32 40C28 40 24 39 21 35Z" fill="#f4f1ea" ${O}/>
    <ellipse cx="32" cy="23" rx="17" ry="3.5" fill="#4a2f8a" ${O}/><path d="M19 23L34 2L45 23Z" fill="#6a4bc0" ${O}/>
    <path d="M33 11l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="#ffd23f"/>`],
  ["shark", "Shark", `${body("#5f84a3")}<path d="M29 15L40 1L44 17Z" fill="#6f95b5" ${O}/>
    <ellipse cx="32" cy="31" rx="18" ry="16" fill="#7aa3c4" ${O}/><path d="M17 34C20 45 26 47 32 47C38 47 44 45 47 34C40 39 24 39 17 34Z" fill="#eef3f7"/>
    <path d="M21 36C27 40 37 40 43 36" fill="none" ${O}/><path d="M24 37.5l2 2.6 2-2.3 2 2.6 2-2.4 2 2.6 2-2.4 2 2.5 2-2.6" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="24" cy="27" r="2.2" fill="${INK}"/><circle cx="40" cy="27" r="2.2" fill="${INK}"/><path d="M20 22l7 3M44 22l-7 3" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M15 29q2 3 0 6M49 29q-2 3 0 6" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>`],
  ["duck", "Duck", `${body("#3f8fd6")}<path d="M20 47L32 55L44 47" fill="none" stroke="#fff" stroke-width="2.5"/>
    <circle cx="32" cy="29" r="15" fill="#ffd23f" ${O}/><path d="M30 14q2-6 5-3q-1 2-3 3" fill="#ffd23f" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="26" cy="26" r="2" fill="${INK}"/><circle cx="38" cy="26" r="2" fill="${INK}"/>
    <ellipse cx="32" cy="34" rx="9" ry="4" fill="#ff8c2b" ${O}/><path d="M24 34h16" stroke="${INK}" stroke-width="1.2"/>${cheeks(31, 20, 44)}`],
  ["ghost", "Ghost", `<path d="M12 63V30C12 16 21 8 32 8S52 16 52 30V63L46 58L40 63L34 58L28 63L22 58L16 63Z" fill="#f4f1ff" ${O}/>
    <ellipse cx="25" cy="28" rx="3.5" ry="5" fill="${INK}"/><ellipse cx="39" cy="28" rx="3.5" ry="5" fill="${INK}"/>
    <ellipse cx="32" cy="40" rx="3" ry="4" fill="${INK}"/>${cheeks(35, 20, 44)}`],
  ["robot", "Robot", `${body("#8f9399")}<rect x="28" y="40" width="8" height="6" fill="#6d7177" ${O}/>
    <path d="M32 14V7" fill="none" ${O}/><circle cx="32" cy="5" r="3" fill="#ff5a4f" ${O}/>
    <rect x="12" y="23" width="5" height="9" rx="1.5" fill="#8f9399" ${O}/><rect x="47" y="23" width="5" height="9" rx="1.5" fill="#8f9399" ${O}/>
    <rect x="16" y="14" width="32" height="28" rx="6" fill="#c3c6cb" ${O}/>
    <circle cx="25" cy="26" r="4" fill="${INK}"/><circle cx="25" cy="26" r="2" fill="#5ff0ff"/><circle cx="39" cy="26" r="4" fill="${INK}"/><circle cx="39" cy="26" r="2" fill="#5ff0ff"/>
    <rect x="23" y="33" width="18" height="5" rx="1.5" fill="#6d7177"/><path d="M27 33v5M31 33v5M35 33v5M39 33v5" stroke="#c3c6cb" stroke-width="1"/>`],
  ["zombie", "Zombie", `${body("#7b6a58")}<path d="M14 64l3-5 3 5M44 64l3-6 3 6M24 50l3 4 2-4" fill="none" stroke="#5b4d40" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="32" cy="29" r="14" fill="#9fb58f" ${O}/><path d="M21 21q3-6 7-6l-1 4 4-5 1 5 4-4" fill="none" stroke="#3d4a33" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="26" cy="29" r="3.4" fill="#fbfbfa" ${O1}/><circle cx="26.6" cy="29.4" r="1.4" fill="${INK}"/><circle cx="38" cy="30" r="1.8" fill="${INK}"/>
    <path d="M27 37.5l2-1.4 2 1.4 2-1.4 2 1.4 2-1.4" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M40 21l4 5M40.6 23.6l1.8-1.4M42 25.4l1.8-1.4" stroke="#6e4a3a" stroke-width="1.1" stroke-linecap="round"/>`],
  ["skeleton", "Skeleton", `${body("#3d3b44")}<path d="M22 50h20M19 55h26M16 60h32" stroke="#f3efe6" stroke-width="2.2" stroke-linecap="round"/><path d="M32 46v18" stroke="#f3efe6" stroke-width="2.4"/>
    <path d="M18 29C18 19 24 15 32 15S46 19 46 29C46 35 43 37 41 38V43H23V38C21 37 18 35 18 29Z" fill="#f3efe6" ${O}/>
    <ellipse cx="26" cy="29" rx="3.6" ry="4" fill="${INK}"/><ellipse cx="38" cy="29" rx="3.6" ry="4" fill="${INK}"/><path d="M32 33l-1.8 3h3.6z" fill="${INK}"/>
    <path d="M26 38.5v4.5M29.4 38.5v4.5M32.8 38.5v4.5M36.2 38.5v4.5" stroke="${INK}" stroke-width="1.1"/>`],
  ["vampire", "Vampire", `<path d="M6 64C6 50 12 42 22 41L32 52L42 41C52 42 58 50 58 64Z" fill="#33333d" ${O}/><path d="M22 41L32 52L42 41L46 46L32 58L18 46Z" fill="#b3202b" ${O1}/>
    <circle cx="32" cy="29" r="14" fill="#e9e4f0" ${O}/><path d="M17.6 27C18 16 25 13 32 13S46 16 46.4 27C42 21 37 20 32 24.6C27 20 22 21 17.6 27Z" fill="#2e2c33" ${O}/>
    <circle cx="26.5" cy="30" r="1.9" fill="#c4222f"/><circle cx="37.5" cy="30" r="1.9" fill="#c4222f"/><path d="M23.5 26.6l5 1M40.5 26.6l-5 1" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M27.6 35.6q4.4 3 8.8 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><path d="M29 36.6l1 2.6 1-2.1zM35 36.6l-1 2.6-1-2.1z" fill="#fff" ${O1}/>`],
];
// Where each premade skin's head is, as [centre y, radius, eye y], so a hat and glasses land on it.
const ANCHOR = { plain: [29, 14, 30], doctor: [30, 13, 31], frog: [24, 15, 20], cat: [31, 16, 29], cowboy: [31, 13, 31], alien: [29, 16, 29], wizard: [32, 12, 31],
  shark: [31, 17, 27], duck: [29, 15, 26], ghost: [27, 19, 28], robot: [28, 16, 26], zombie: [29, 14, 29.5], skeleton: [29, 14, 29], vampire: [29, 14, 30] };
function accessories(l) {
  const [cy, r, ey] = ANCHOR[l.base] ?? ANCHOR.plain, s = r / 14;
  const hat = hatAllowed(l) ? (HAT[l.hat] ?? HAT.none)() : "";
  const glasses = (GLASSES[l.glasses] ?? GLASSES.none)();
  return (glasses ? `<g transform="translate(32 ${ey}) scale(${s.toFixed(3)}) translate(-32 -${EY})">${glasses}</g>` : "") +
    (hat ? `<g transform="translate(32 ${cy}) scale(${s.toFixed(3)}) translate(-32 -29)">${hat}</g>` : "");
}

// An open chair: a dashed outline.
const EMPTY = `<g fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3" opacity=".6"><path d="M8 64C8 51 18 45 32 45S56 51 56 64"/><circle cx="32" cy="29" r="13"/></g>`;

export const isAvatar = (k) => AVATARS.some(([a]) => a === k);
// The bust's inner markup for a look (object) or a premade skin key (string).
export function lookInner(look) {
  const l = typeof look === "string" ? { ...DEFAULT_LOOK, base: look, hat: "none", glasses: "none" } : { ...DEFAULT_LOOK, ...look };
  if (l.base === "custom") return customSvg(l);
  return (AVATARS.find(([k]) => k === l.base) ?? AVATARS[0])[2] + accessories(l);
}
// key: a premade skin key, a look object, or null for an open chair.
export const avatarSvg = (key, cls = "") => `<svg viewBox="0 0 64 64" aria-hidden="true"${cls ? ` class="${cls}"` : ""}>${key ? lookInner(key) : EMPTY}</svg>`;

// Skins by player name (case and spaces around it don't matter), for players who haven't picked a look:
// anyone who sits down as "beer" shows as the doctor.
export const SKINS = { beer: "doctor" };

// A table's avatars, one per seat: open chairs none, bots the robot, a player their look (the server sends it with the
// seat), else a listed name's skin, else plain.
export const seatAvatar = (s) => s.kind === "open" ? null : s.kind === "bot" ? "robot"
  : s.look && typeof s.look === "object" ? s.look : SKINS[String(s.name ?? "").trim().toLowerCase()] ?? "plain";
export const tableAvatars = (seats) => seats.map(seatAvatar);
