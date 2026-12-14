// Themed face-card art (J, Q, K, A, 2 of a suit), drawn into the card's middle by cards-svg.js when that suit has a set
// equipped. Court cards (J Q K) are like a real deck's: a bust on top and the same bust upside down below, in a frame
// between the corner indexes. The ace is one big emblem; the 2 is the theme's mascot, which plays a short animation
// when it lands on the pile (CARD_ART_CSS; it runs off the pile's --el, so a re-render resumes it, never restarts it).
// Pure: theme, rank, suit in, SVG markup out.
import { lookInner } from "./avatars.js";
import { FULL_CSS, fullFace, isFullArt } from "./card-full.js";
export { isFullArt };

const INK = "#2e2c33";
const O = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const SUIT = ["♠", "♣", "♦", "♥"];
const RED = (s) => s >= 2;

// The frame, in card units (the card is 60×84; the corner indexes stay clear of it).
const FX = 15.5, FY = 7, FW = 30, FH = 70;

// Extra 64-grid pieces some busts wear on top of their look.
const CROWN = (c = "#f2c94c") => `<path d="M21 17L21 6L26.5 11L32 3.5L37.5 11L43 6L43 17Z" fill="${c}" ${O}/><circle cx="32" cy="12.6" r="1.8" fill="#d6453d"/>`;
const WITCH = `<path d="M13 19.5Q32 13 51 19.5Q32 24 13 19.5Z" fill="#3a2d4a" ${O}/><path d="M21.5 18L36 -6L42.5 17.5Z" fill="#3a2d4a" ${O}/><path d="M22.4 15.6Q32 13.6 41.8 15.4" fill="none" stroke="#9ad46e" stroke-width="2.2"/>`;
const HELMET = `<circle cx="32" cy="29" r="19" fill="#cfe6f5" fill-opacity=".28" stroke="#e8edf2" stroke-width="2.6"/><path d="M20 19q5-6 12-6.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`;
const NEON = (c) => `filter="drop-shadow(0 0 1.6px ${c})"`;

// Animal busts (64 grid), for the jungle court.
const MONKEY = `<path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="#c25f3a" ${O}/><circle cx="16" cy="30" r="6" fill="#8a5a3b" ${O}/><circle cx="48" cy="30" r="6" fill="#8a5a3b" ${O}/><circle cx="16" cy="30" r="3" fill="#e9c39a"/><circle cx="48" cy="30" r="3" fill="#e9c39a"/>
  <circle cx="32" cy="29" r="15" fill="#8a5a3b" ${O}/><path d="M22 31C22 24 27 23 32 25C37 23 42 24 42 31C42 39 37 42 32 42S22 39 22 31Z" fill="#e9c39a"/>
  <circle cx="27.5" cy="29" r="1.9" fill="${INK}"/><circle cx="36.5" cy="29" r="1.9" fill="${INK}"/><path d="M28 36.5q4 3 8 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><path d="M30.5 33h3" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`;
const PARROT = `<path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="#2f9e5a" ${O}/><path d="M14 56q6-6 12-2M50 56q-6-6-12-2" fill="none" stroke="#ffd23f" stroke-width="2.4" stroke-linecap="round"/>
  <ellipse cx="32" cy="29" rx="14" ry="15" fill="#d6453d" ${O}/><ellipse cx="32" cy="31" rx="8" ry="7" fill="#fbfbfa" opacity=".9"/>
  <circle cx="27" cy="27" r="2" fill="${INK}"/><circle cx="37" cy="27" r="2" fill="${INK}"/><path d="M28.5 31Q32 29 35.5 31Q35 38 32 41Q30.6 37 28.5 31Z" fill="#ffc531" ${O}/>
  <path d="M28 15q4-7 8 0" fill="#3f7fd6" ${O}/>`;
const LION = `<path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="#b8862e" ${O}/>
  ${Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `<circle cx="${(32 + 17 * Math.cos(a)).toFixed(1)}" cy="${(30 + 17 * Math.sin(a)).toFixed(1)}" r="6.5" fill="#c8642d" ${O}/>`; }).join("")}
  <circle cx="32" cy="30" r="14" fill="#e9b04f" ${O}/><circle cx="27" cy="28" r="1.9" fill="${INK}"/><circle cx="37" cy="28" r="1.9" fill="${INK}"/>
  <path d="M29.5 33h5l-2.5 2.6z" fill="#7a4a24"/><path d="M32 35.6q-2.4 3-5 1.4M32 35.6q2.4 3 5 1.4" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>`;

// Garden court busts (64 grid): a gnome, a bee queen, an old gardener. FACEFX adds a soft shade and a highlight to a round head.
const FACEFX = `<path d="M40.8 20.6Q47.4 27 43.6 38.4Q48.4 33.2 46.2 25.2Q45 22 40.8 20.6Z" fill="#a8694a" opacity=".2"/><path d="M22.4 24.4Q24 20.4 28.4 18.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55"/>`;
const GNOME = `<path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="#3f9a5e" ${O}/><path d="M12 58q3-1.6 5 .4M47 58q3-1.6 5 .4" fill="none" stroke="#2a7444" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="53" r="1.5" fill="#ffd23f"/><circle cx="50" cy="53" r="1.5" fill="#ffd23f"/>
  <circle cx="32" cy="30" r="13" fill="#f6d7bf" ${O}/>${FACEFX}<circle cx="23" cy="33.6" r="2.6" fill="#f08a82" opacity=".45"/><circle cx="41" cy="33.6" r="2.6" fill="#f08a82" opacity=".45"/>
  <path d="M17.6 31Q16.6 52 32 59Q47.4 52 46.4 31Q42 40 32 40Q22 40 17.6 31Z" fill="#fbfbfa" ${O}/><path d="M25 47q2.4 3.4 5 1M36 50q3.4 1.6 5.4-1.6M22 40q1.4 2.4 3.8 2.6" fill="none" stroke="#cdc8d6" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="32" cy="35" r="3.8" fill="#f08a82" ${O}/><circle cx="30.8" cy="33.8" r="1.1" fill="#fff" opacity=".7"/><circle cx="26.6" cy="29" r="1.9" fill="${INK}"/><circle cx="37.4" cy="29" r="1.9" fill="${INK}"/>
  <path d="M22.6 26q3.6-3 7.2-.4M34.2 25.6q3.6-2.6 7.2.4" fill="none" stroke="#e4e0ea" stroke-width="3" stroke-linecap="round"/>
  <path d="M17.4 26C17.6 17 25 11 35 2.6C36.6 11.6 42.6 17 46.6 26Q32 21.6 17.4 26Z" fill="#d6453d" ${O}/><path d="M23.6 19Q28 12.4 33 8" fill="none" stroke="#ff9a8f" stroke-width="2.2" stroke-linecap="round" opacity=".85"/><circle cx="39" cy="17.4" r="1.4" fill="#fbfbfa" opacity=".9"/>`;
const BEEQ = `<ellipse cx="13.4" cy="38" rx="8.4" ry="13.6" transform="rotate(-24 13.4 38)" fill="#e2f4ff" ${O} stroke-width="1.6"/><ellipse cx="50.6" cy="38" rx="8.4" ry="13.6" transform="rotate(24 50.6 38)" fill="#e2f4ff" ${O} stroke-width="1.6"/>
  <path d="M10 34q2-5 5-7M54 34q-2-5-5-7" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M24 18Q18 9 12.6 7.4M40 18Q46 9 51.4 7.4" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/><circle cx="12.6" cy="7.4" r="2.5" fill="#ffd23f" ${O} stroke-width="1.4"/><circle cx="51.4" cy="7.4" r="2.5" fill="#ffd23f" ${O} stroke-width="1.4"/>
  <clipPath id="gd-bee"><path d="M8 64C8 51 18 45 32 45S56 51 56 64Z"/></clipPath><path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="#ffd23f"/><g clip-path="url(#gd-bee)"><path d="M0 51.6h64v3.8H0zM0 59h64v5H0z" fill="${INK}"/><path d="M12 48q-4 6-4 12" fill="none" stroke="#fff" stroke-width="2" opacity=".35"/></g><path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="none" ${O}/>
  <path d="M20 46Q32 55 44 46Q41 51 37 50.6 34.6 54 32 52 29.4 54 27 50.6 23 51 20 46Z" fill="#fff6d2" ${O} stroke-width="1.6"/>
  <circle cx="32" cy="29" r="14" fill="#ffe688" ${O}/>${FACEFX}<circle cx="22.6" cy="34" r="3" fill="#ff8f9c" opacity=".5"/><circle cx="41.4" cy="34" r="3" fill="#ff8f9c" opacity=".5"/>
  <ellipse cx="26.4" cy="29" rx="2.5" ry="3.3" fill="${INK}"/><ellipse cx="37.6" cy="29" rx="2.5" ry="3.3" fill="${INK}"/><circle cx="27.2" cy="27.6" r="1" fill="#fff"/><circle cx="38.4" cy="27.6" r="1" fill="#fff"/>
  <path d="M22.6 24.4q3.2-2.4 6.2-.6M35.2 23.8q3-1.8 6.2.6" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/><path d="M28.4 35.4q3.6 3.4 7.2 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`;
const GARDENER = `<path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="#f3e9c9" ${O}/><path d="M20 64V54Q20 51 23 51H41Q44 51 44 54V64Z" fill="#4f9a4a" ${O} stroke-width="1.6"/><path d="M23 51L19 46M41 51L45 46" fill="none" stroke="#4f9a4a" stroke-width="3.6" stroke-linecap="round"/><circle cx="23" cy="54.4" r="1.2" fill="#ffd23f"/><circle cx="41" cy="54.4" r="1.2" fill="#ffd23f"/>
  <g transform="translate(36 58.4)"><circle cx="0" cy="-2.4" r="1.8" fill="#e0483f"/><circle cx="2.4" cy="0" r="1.8" fill="#e0483f"/><circle cx="0" cy="2.4" r="1.8" fill="#e0483f"/><circle cx="-2.4" cy="0" r="1.8" fill="#e0483f"/><circle r="1.6" fill="#ffd23f"/></g>
  <circle cx="18.2" cy="31" r="3.4" fill="#e8b48a" ${O} stroke-width="1.6"/><circle cx="45.8" cy="31" r="3.4" fill="#e8b48a" ${O} stroke-width="1.6"/>
  <circle cx="32" cy="29" r="14" fill="#e8b48a" ${O}/>${FACEFX}<circle cx="22.6" cy="34" r="2.8" fill="#e8776a" opacity=".4"/><circle cx="41.4" cy="34" r="2.8" fill="#e8776a" opacity=".4"/>
  <path d="M18.4 31Q19 44.6 32 47.4Q45 44.6 45.6 31Q41 36.6 32 36.6Q23 36.6 18.4 31Z" fill="#d9d6df" ${O} stroke-width="1.8"/>
  <circle cx="32" cy="33.2" r="2.8" fill="#dc9470" ${O} stroke-width="1.4"/><path d="M23.6 35.4q4.2-3.8 8.4-.4q4.2-3.4 8.4.4q-4.2 3.6-8.4.8q-4.2 2.8-8.4-.8z" fill="#f4f2f8" ${O} stroke-width="1.5"/>
  <path d="M24.2 28.8q2.2-2.8 4.4 0M35.4 28.8q2.2-2.8 4.4 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/><path d="M22.8 24.8q3.2-3 7.4-.6M33.8 24.2q4.2-2.4 7.4.6" fill="none" stroke="#d9d6df" stroke-width="3" stroke-linecap="round"/>`;
const IVY = `<path d="M21 18q-6-1-8-7.4q6 0 8 7.4zM43 18q6-1 8-7.4q-6 0-8 7.4z" fill="#4fae5c" ${O} stroke-width="1.5"/>`;

const c = (o) => ({ base: "custom", hat: "none", glasses: "none", face: "none", ...o });
// theme → { bg, trim, glow?, court: [J, Q, K] as [look | svg string, extra svg], ace(suit) svg, two(suit) svg }
// Ace and 2 art are drawn in frame units (30×70).
export const ART = {
  garden: {
    bg: "#e3f2fb", trim: "#5f9a3c",
    court: [[GNOME], [BEEQ, CROWN("#ffb62e")], [GARDENER, CROWN() + IVY]],
    // A sunflower: two rings of petals around a seeded disc, on a stem with two leaves.
    ace: () => `<g transform="translate(15 32)"><path d="M0 12V40" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M0 12V40" stroke="#4fae5c" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M0 27Q-8 21 -13.4 25Q-7 32.4 0 29.6Z" fill="#4fae5c" ${O} stroke-width="1.2"/><path d="M0 33Q8 27 13.4 31Q7 38.4 0 35.6Z" fill="#3f9a4c" ${O} stroke-width="1.2"/>
      ${[0, 1].map((r) => Array.from({ length: 12 }, (_, i) => `<ellipse cx="0" cy="-9" rx="3.4" ry="5.6" transform="rotate(${i * 30 + r * 15})" fill="${r ? "#ffd23f" : "#f5a623"}" ${O} stroke-width="1.1"/>`).join("")).join("")}
      <circle r="7.4" fill="#7a4a24" ${O} stroke-width="1.4"/><circle r="5.2" fill="#5a3418"/>${Array.from({ length: 22 }, (_, i) => { const a = (i + 1) * 2.4; return `<circle cx="${(1.3 * Math.sqrt(i + 1) * Math.cos(a)).toFixed(1)}" cy="${(1.3 * Math.sqrt(i + 1) * Math.sin(a)).toFixed(1)}" r=".55" fill="#c08a4a"/>`; }).join("")}
      <path d="M-5.4 -2.4Q-4 -5.4 -.6 -6" fill="none" stroke="#e0b078" stroke-width="1.2" stroke-linecap="round"/></g>`,
    // The snail crawls in from the left and waves its eyestalks; a bee buzzes in and hovers.
    two: () => `<path d="M0 70V59l3 3 2.4-6 3 5 2.6-7 2.4 6 3-5 2.4 6 3-6 2.4 6 2.8-4 3 4V70Z" fill="#5f9a3c"/>
      <g class="crawl"><g transform="translate(-2.4 0)"><path d="M1.6 60Q1 55 6 54.4H21Q27 54.4 28.6 58Q29 60.6 25 60.6H4Q1.8 60.6 1.6 60Z" fill="#f0c9a0" ${O} stroke-width="1.3"/><circle cx="24.4" cy="55.6" r="4.4" fill="#f0c9a0" ${O} stroke-width="1.3"/>
      <g class="stalk"><path d="M23.4 52.4L22.2 45.6" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/><circle cx="22" cy="44.6" r="2" fill="#fff" ${O} stroke-width="1"/><circle cx="22.4" cy="44.8" r=".8" fill="${INK}"/></g>
      <g class="stalk"><path d="M26.4 52.8L28 46.4" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/><circle cx="28.2" cy="45.4" r="2" fill="#fff" ${O} stroke-width="1"/><circle cx="28.6" cy="45.6" r=".8" fill="${INK}"/></g>
      <path d="M23.2 57.2q1.6 1.4 3.4.2" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>
      <circle cx="12.6" cy="47.6" r="10" fill="#d6703a" ${O} stroke-width="1.4"/><path d="M12.6 47.6Q14.8 45.4 12.8 43.6Q9.6 43 8.6 46.4Q8.6 52 13.6 52.6Q19.4 52 20 46.6Q19.4 40 12.6 39.2" fill="none" stroke="#8e4524" stroke-width="1.5" stroke-linecap="round"/><path d="M6.4 43.4Q8 40 11.6 38.8" fill="none" stroke="#ffc690" stroke-width="1.6" stroke-linecap="round"/></g></g>
      <g class="bee"><g class="wing"><ellipse cx="10.4" cy="17.4" rx="3.4" ry="2" fill="#e2f4ff" ${O} stroke-width=".9"/><ellipse cx="15.4" cy="16.6" rx="3.4" ry="2" fill="#e2f4ff" ${O} stroke-width=".9"/></g><ellipse cx="13" cy="21" rx="5.6" ry="4.2" fill="#ffd23f" ${O} stroke-width="1.1"/><path d="M11.6 17.2v7.6M15.4 17.2v7.6" stroke="${INK}" stroke-width="1.5"/><circle cx="8.8" cy="20.4" r=".9" fill="${INK}"/></g>`,
  },
  pirates: {
    bg: "#f1e2bf", trim: "#8a5a2b", sea: true,
    court: [[c({ skin: "tan", eyes: "wink", mouth: "grin", face: "freckles", hair: "short", hairColor: "ginger", outfit: "stripes", glasses: "eyepatch" })],
      [c({ skin: "light", eyes: "happy", mouth: "smirk", face: "blush", hair: "long", hairColor: "black", outfit: "suit", hat: "tricorn" })],
      [c({ skin: "golden", eyes: "angry", mouth: "flat", face: "beard", hair: "long", hairColor: "black", outfit: "robe", hat: "tricorn", glasses: "eyepatch" })]],
    ace: () => `<g transform="translate(15 35)"><path d="M-11 9L11 -5M-11 -5L11 9" stroke="#f3efe6" stroke-width="4" stroke-linecap="round"/><path d="M-11 9L11 -5M-11 -5L11 9" stroke="${INK}" stroke-width="1.2" stroke-linecap="round" opacity=".4"/>
      <path d="M-8 -6C-8 -16 8 -16 8 -6C8 -2 6 -1 5 0V3H-5V0C-6 -1 -8 -2 -8 -6Z" fill="#f3efe6" ${O}/><circle cx="-3.4" cy="-6.4" r="2.2" fill="${INK}"/><circle cx="3.4" cy="-6.4" r="2.2" fill="${INK}"/><path d="M0 -3.4l-1 1.6h2z" fill="${INK}"/></g>`,
    // The kraken rises out of the sea and waves.
    two: () => `<rect x="0" y="50" width="30" height="20" fill="#3f7fd6" opacity=".55"/>
      <g class="rise"><g class="tl"><path d="M8 52C2 46 3 38 7 36C5 41 7 45 11 48Z" fill="#8a5cf0" ${O} stroke-width="1.2"/></g><g class="tr"><path d="M22 52C28 46 27 38 23 36C25 41 23 45 19 48Z" fill="#8a5cf0" ${O} stroke-width="1.2"/></g>
      <path d="M6 54C6 40 10 30 15 30S24 40 24 54Z" fill="#a37cf5" ${O} stroke-width="1.2"/><circle cx="11.6" cy="42" r="2.6" fill="#fff"/><circle cx="18.4" cy="42" r="2.6" fill="#fff"/><circle cx="12" cy="42.5" r="1.3" fill="${INK}"/><circle cx="18.8" cy="42.5" r="1.3" fill="${INK}"/><path d="M12.6 48q2.4 1.6 4.8 0" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round"/></g>
      <path d="M0 52q3.75-2.4 7.5 0t7.5 0 7.5 0 7.5 0V70H0Z" fill="#2f63ad"/>`,
  },
  jungle: {
    bg: "#e2f0d2", trim: "#4f8a3a",
    court: [[MONKEY], [PARROT, CROWN("#f2c94c")], [LION, CROWN()]],
    ace: () => `<g transform="translate(15 37)"><path d="M0 18V-6" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/>${[-60, -20, 20, 60, 100, 140].map((a) => `<path transform="rotate(${a} 0 -6)" d="M0 -6Q8 -14 16 -8Q8 -9 0 -6Z" fill="#4fae5c" ${O} stroke-width="1"/>`).join("")}<circle cx="-2.4" cy="-3" r="2" fill="#8a5a2b"/><circle cx="2" cy="-2.4" r="2" fill="#8a5a2b"/></g>`,
    // The snake pops up out of the grass and flicks its tongue.
    two: () => `<g class="rise"><path d="M15 70V44Q15 34 21 34" fill="none" stroke="#4fae5c" stroke-width="6" stroke-linecap="round"/><path d="M15 70V44Q15 34 21 34" fill="none" stroke="#ffd23f" stroke-width="1.4" stroke-dasharray="2 3"/>
      <ellipse cx="21" cy="33" rx="5" ry="4" fill="#4fae5c" ${O} stroke-width="1.2"/><circle cx="22.4" cy="31.6" r="1" fill="${INK}"/><g class="tongue"><path d="M26 33.4h4l1.4-1.2M30 33.4l1.4 1.2" fill="none" stroke="#e0483f" stroke-width=".9" stroke-linecap="round"/></g></g>
      <path d="M0 70V58l3 4 2-7 3 6 3-8 2 7 3-6 2 8 3-7 2 6 3-5 4 5v9Z" fill="#4f8a3a"/>`,
  },
  spooky: {
    bg: "#d9d0e6", trim: "#5b3fa0",
    court: [["zombie"], [c({ skin: "lime", eyes: "wink", mouth: "smirk", hair: "long", hairColor: "violet", outfit: "robe" }), WITCH], [{ base: "vampire", hat: "none", glasses: "none" }, CROWN("#c9ced6")]],
    ace: () => `<g transform="translate(15 36)"><path d="M0 -12q1-4 4-4" fill="none" stroke="#4f8a3a" stroke-width="2" stroke-linecap="round"/><ellipse cx="-5" cy="0" rx="7" ry="11" fill="#ff8c2b" ${O} stroke-width="1.2"/><ellipse cx="5" cy="0" rx="7" ry="11" fill="#ff8c2b" ${O} stroke-width="1.2"/><ellipse cx="0" cy="0" rx="6" ry="11.4" fill="#ff9d45" ${O} stroke-width="1.2"/>
      <path d="M-7 -3l3-3 2 3zM7 -3l-3-3-2 3zM-6 4l2 2 2-2 2 2 2-2 2 2 2-2Q0 10 -6 4Z" fill="${INK}"/></g>`,
    // The ghost floats up and says boo.
    two: () => `<g class="float"><path d="M6 60V38C6 30 10 26 15 26S24 30 24 38V60L21 57L18 60L15 57L12 60L9 57Z" fill="#f4f1ff" ${O} stroke-width="1.2"/><ellipse cx="12" cy="38" rx="1.8" ry="2.6" fill="${INK}"/><ellipse cx="18" cy="38" rx="1.8" ry="2.6" fill="${INK}"/><ellipse cx="15" cy="45" rx="1.8" ry="2.4" fill="${INK}"/></g>
      <text class="boo" x="15" y="18" text-anchor="middle" font-family="Big Shoulders Display, Impact, sans-serif" font-weight="900" font-size="10" fill="#5b3fa0">BOO</text>`,
  },
  space: {
    bg: "#1f2850", trim: "#8ccbf0", stars: true,
    court: [[c({ skin: "tan", eyes: "wide", mouth: "grin", hair: "short", hairColor: "brown", outfit: "plain" }), HELMET], [{ base: "alien", hat: "crown", glasses: "none" }], [{ base: "robot", hat: "crown", glasses: "none" }]],
    ace: () => `<g transform="translate(15 35)"><circle r="9" fill="#ffb347" ${O} stroke-width="1.2"/><path d="M-5 -4q4 2 9 -1M-7 3q6 2 13 0" fill="none" stroke="#e08a2b" stroke-width="1.4"/><ellipse rx="15" ry="4" fill="none" stroke="#8ccbf0" stroke-width="2" transform="rotate(-18)"/></g>`,
    // The rocket blasts off and comes back down.
    two: () => `<g class="launch"><g class="flame"><path d="M12 54Q15 66 18 54Z" fill="#ff7a1a"/><path d="M13.6 54Q15 61 16.4 54Z" fill="#ffd23f"/></g>
      <path d="M15 24C20 29 21 38 20 54H10C9 38 10 29 15 24Z" fill="#f3efe6" ${O} stroke-width="1.2"/><path d="M10 46L5 54H10ZM20 46L25 54H20Z" fill="#d6453d" ${O} stroke-width="1.2"/><circle cx="15" cy="37" r="2.6" fill="#8ccbf0" ${O} stroke-width="1"/></g>`,
  },
  royal: {
    bg: "#211b3d", trim: "#ff7ab8", neon: true,
    court: [[c({ skin: "sky", eyes: "dots", mouth: "smirk", hair: "spiky", hairColor: "pink", outfit: "tux", glasses: "pixel" })],
      [c({ skin: "lilac", eyes: "happy", mouth: "smile", face: "blush", hair: "long", hairColor: "blue", outfit: "robe", hat: "halo" })],
      [c({ skin: "gilded", eyes: "laser", mouth: "flat", face: "beard", hair: "short", hairColor: "violet", outfit: "robe", hat: "crown" })]],
    ace: (s) => `<g transform="translate(15 35)" ${NEON("#ff7ab8")}><path d="M0 -14L11 0L0 14L-11 0Z" fill="none" stroke="${RED(s) ? "#ff7ab8" : "#5ff0ff"}" stroke-width="2.2" stroke-linejoin="round"/><path d="M0 -8L6 0L0 8L-6 0Z" fill="${RED(s) ? "#ff7ab8" : "#5ff0ff"}" opacity=".5"/></g>`,
    // Jackpot: the 2 glows and coins rain down.
    two: (s) => `<text class="glow" x="15" y="44" text-anchor="middle" font-family="Big Shoulders Display, Impact, sans-serif" font-weight="900" font-size="26" fill="none" stroke="${RED(s) ? "#ff7ab8" : "#5ff0ff"}" stroke-width="1.4" ${NEON(RED(s) ? "#ff7ab8" : "#5ff0ff")}>2</text>
      ${[[5, 0], [13, 0.25], [22, 0.1], [9, 0.45], [19, 0.6], [26, 0.35]].map(([x, d]) => `<g class="coin" style="--cd:${d}s"><circle cx="${x}" cy="-4" r="2.6" fill="#f2c94c" stroke="#b88a1e" stroke-width=".8"/></g>`).join("")}`,
  },
};

const bust = (who, extra = "") => `<g transform="translate(0 4.2) scale(.469)">${typeof who === "string" && who.startsWith("<") ? who : lookInner(who)}${extra}</g>`;

function backdrop(t, s) {
  let out = `<rect width="${FW}" height="${FH}" fill="${t.bg}"/>`;
  if (t.stars) out += [[4, 6], [25, 10], [8, 30], [27, 40], [3, 52], [20, 63], [14, 20], [24, 55]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6" fill="#fff" opacity=".8"/>`).join("");
  if (t.neon) out += `<path d="M0 17.5h30M0 52.5h30" stroke="${t.trim}" stroke-width=".4" opacity=".4"/>`;
  // Tiny suit marks in the frame's corners: the set is for this suit.
  const col = RED(s) ? "#a63a30" : "#262833";
  out += `<text x="2.2" y="6" font-size="5" fill="${t.neon || t.stars ? t.trim : col}" font-family="system-ui, sans-serif">${SUIT[s]}</text><text x="27.8" y="68" font-size="5" fill="${t.neon || t.stars ? t.trim : col}" font-family="system-ui, sans-serif" text-anchor="end">${SUIT[s]}</text>`;
  return out;
}

// The middle of a themed card: rank 8-12 (J Q K A 2), suit 0-3. Returns "" when the theme is unknown.
// A full-art theme (card-full.js) returns the whole face instead, which cards-svg.js draws under the corner indexes.
export function themedCenter(theme, rank, suit) {
  if (isFullArt(theme)) return rank >= 8 ? fullFace(theme, rank, suit) : "";
  const t = ART[theme];
  if (!t || rank < 8) return "";
  let inner = backdrop(t, suit);
  if (rank <= 10) {
    const [who, extra = ""] = t.court[rank - 8];
    const half = bust(who, extra);
    inner += `<g>${half}</g><g transform="rotate(180 15 35)">${half}</g><path d="M0 35h30" stroke="${t.trim}" stroke-width=".9"/>`;
  } else if (rank === 11) inner += t.ace(suit);
  else inner += `<g class="fx2 fx2-${theme}">${t.two(suit)}</g>`;
  return `<svg class="art art-${theme}" x="${FX}" y="${FY}" width="${FW}" height="${FH}" viewBox="0 0 ${FW} ${FH}">${inner}</svg>` +
    `<rect x="${FX}" y="${FY}" width="${FW}" height="${FH}" rx="1.6" fill="none" stroke="${t.trim}" stroke-width="1.2"${t.neon ? ` ${NEON(t.trim)}` : ""}/>`;
}

// The 2's animations. They play on a card on the pile that just landed (.play.land carries --el, the ms since it
// landed); .play2 on any parent plays them too (the locker's preview). They start once the slide-in is done.
const on = (sel) => `:is(.play.land, .play2) .card .fx2-${sel}`;
const at = (dur, d = 0) => `${dur}s ease-in-out calc(${450 + d * 1000}ms - var(--el, 0ms)) both`;
export const CARD_ART_CSS = `
.card .art { overflow: hidden; }
.card .fx2 * { transform-box: fill-box; }
${on("garden")} .crawl { animation: ca-crawl ${at(1.3)}; }
${on("garden")} .stalk { transform-origin: 50% 100%; animation: ca-stalk .3s ease-in-out calc(1750ms - var(--el, 0ms)) 5 alternate both; }
${on("garden")} .bee { animation: ca-bee ${at(1.2)}; }
${on("garden")} .wing { transform-origin: 50% 100%; animation: ca-flutter .07s linear calc(450ms - var(--el, 0ms)) 20 alternate both; }
${on("pirates")} .rise { animation: ca-rise ${at(0.6)}; }
${on("pirates")} .tl { transform-origin: 100% 100%; animation: ca-wave .35s ease-in-out calc(1050ms - var(--el, 0ms)) 4 alternate both; }
${on("pirates")} .tr { transform-origin: 0% 100%; animation: ca-wave2 .35s ease-in-out calc(1050ms - var(--el, 0ms)) 4 alternate both; }
${on("jungle")} .rise { animation: ca-rise ${at(0.5)}; }
${on("jungle")} .tongue { transform-origin: 0% 50%; animation: ca-flick .18s linear calc(950ms - var(--el, 0ms)) 6 alternate both; }
${on("spooky")} .float { animation: ca-float ${at(1.4)}; }
${on("spooky")} .boo { transform-origin: 50% 50%; animation: ca-boo ${at(0.5, 0.5)}; }
${on("space")} .launch { animation: ca-launch ${at(1.6)}; }
${on("space")} .flame { transform-origin: 50% 0%; animation: ca-flame .12s linear calc(450ms - var(--el, 0ms)) 14 alternate both; }
${on("royal")} .glow { animation: ca-glow ${at(1.4)}; }
${on("royal")} .coin { animation: ca-coin 1s cubic-bezier(.5,0,.8,.6) calc(450ms + var(--cd) - var(--el, 0ms)) both; }
/* A skinned card catches the light as it lands in your hand on the deal (style.css dealin) and on the pile. */
.hand.dealing .card.themed { animation: ca-drawn .7s ease-out calc(1100ms + var(--i, 0) * 45ms - var(--el, 0ms)) both; }
.play.land .card.themed { animation: ca-drawn .7s ease-out calc(380ms - var(--el, 0ms)) both; }
@keyframes ca-drawn { 0%, 100% { filter: none; } 35% { filter: brightness(1.35) drop-shadow(0 0 5px #ffd76a); } }
@keyframes ca-crawl { from { transform: translateX(-34px); } to { transform: none; } }
@keyframes ca-stalk { from { transform: rotate(0); } to { transform: rotate(14deg); } }
@keyframes ca-bee { 0% { transform: translate(-22px, 16px); } 40% { transform: translate(8px, -6px); } 70% { transform: translate(-2px, 5px); } 100% { transform: none; } }
@keyframes ca-flutter { from { transform: scaleY(1); } to { transform: scaleY(.45); } }
@keyframes ca-rise { from { transform: translateY(26px); } to { transform: none; } }
@keyframes ca-wave { from { transform: rotate(0); } to { transform: rotate(-22deg); } }
@keyframes ca-wave2 { from { transform: rotate(0); } to { transform: rotate(22deg); } }
@keyframes ca-flick { from { transform: scaleX(.2); } to { transform: scaleX(1); } }
@keyframes ca-float { 0% { transform: translateY(30px); opacity: 0; } 40% { transform: translateY(-4px); opacity: 1; } 70% { transform: translateY(2px); } 100% { transform: none; } }
@keyframes ca-boo { 0% { transform: scale(0); } 70% { transform: scale(1.3); } 100% { transform: scale(1); } }
@keyframes ca-launch { 0% { transform: none; } 15% { transform: translateY(2px); } 50% { transform: translateY(-80px); } 50.01% { transform: translateY(80px); } 100% { transform: none; } }
@keyframes ca-flame { from { transform: scaleY(.6); } to { transform: scaleY(1.3); } }
@keyframes ca-glow { 0%, 100% { stroke-width: 1.4; } 30%, 70% { stroke-width: 2.6; } 50% { stroke-width: 1.6; } }
@keyframes ca-coin { from { transform: translateY(0); opacity: 1; } 85% { opacity: 1; } to { transform: translateY(78px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .card .fx2 *, .card.themed { animation: none !important; } }
${FULL_CSS}`;
