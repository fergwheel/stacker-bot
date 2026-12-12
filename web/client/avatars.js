// Avatars (camera views): busts on a 64×64 grid, drawn in place of the seat numbers. Everyone is the plain white
// default; bots are the robot; a player listed in SKINS (by name) gets that skin. Pure and shared, like render.js.
const O = `stroke="#2e2c33" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`; // soft charcoal outline
const INK = "#2e2c33";
const body = (fill) => `<path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="${fill}" ${O}/>`;
const cheeks = (y, l = 18, r = 46) => `<circle cx="${l}" cy="${y}" r="2.6" fill="#f28b9b" opacity=".65"/><circle cx="${r}" cy="${y}" r="2.6" fill="#f28b9b" opacity=".65"/>`;

// [key, name, svg body]
export const AVATARS = [
  ["plain", "Default", `<path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="#fbfbfa" ${O}/><path d="M14 64C15 56 21 52 26 51" fill="none" stroke="#d9d8d4" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="32" cy="29" r="14" fill="#fbfbfa" ${O}/><path d="M22 36Q26 41 33 41.5" fill="none" stroke="#e4e3df" stroke-width="2.5" stroke-linecap="round"/>`],
  ["doctor", "Doctor", `<path d="M8 64C8 51 18 45 32 45S56 51 56 64Z" fill="#f7f8fa" ${O}/><path d="M24 46L32 56L40 46Z" fill="#4fb3a6" ${O}/>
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
];
// An open chair: a dashed outline.
const EMPTY = `<g fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3" opacity=".6"><path d="M8 64C8 51 18 45 32 45S56 51 56 64"/><circle cx="32" cy="29" r="13"/></g>`;

export const isAvatar = (k) => AVATARS.some(([a]) => a === k);
export const avatarSvg = (key) => `<svg viewBox="0 0 64 64" aria-hidden="true">${key ? (AVATARS.find(([k]) => k === key) ?? AVATARS[0])[2] : EMPTY}</svg>`;

// Custom skins, by player name (case and spaces around it don't matter). Client-side for now, so a name is all it
// takes: anyone who sits down as "beer" shows as the doctor.
export const SKINS = { beer: "doctor" };

// A table's avatars, one per seat: open chairs none, bots the robot, listed players their skin, everyone else plain.
export const seatAvatar = (s) => s.kind === "open" ? null : s.kind === "bot" ? "robot" : SKINS[String(s.name ?? "").trim().toLowerCase()] ?? "plain";
export const tableAvatars = (seats) => seats.map(seatAvatar);
