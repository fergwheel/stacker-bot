// Themed face cards (J, Q, K, A, 2 of a suit), drawn by cards-svg.js when the deck you play with has a theme. Every
// deck is full-art (card-full.js): the art covers the whole face, and cards-svg.js draws the corner indexes over it.
// The 2s animate when they land on the pile (CARD_ART_CSS; it runs off the pile's --el, so a re-render resumes it,
// never restarts it). Pure: theme, rank, suit in, SVG markup out.
import { FULL_CSS, fullBack, fullFace, isFullArt } from "./card-full.js";
export { fullBack, isFullArt };

// The face of a themed card: rank 8-12 (J Q K A 2), suit 0-3. Returns "" when the theme is unknown or the rank is
// not a face card.
export function themedCenter(theme, rank, suit) {
  return isFullArt(theme) && rank >= 8 ? fullFace(theme, rank, suit) : "";
}

// .play2 on any parent plays the 2s' animations too (the locker's preview).
export const CARD_ART_CSS = `
.card .fx2 * { transform-box: fill-box; }
/* A skinned card catches the light as it lands in your hand on the deal (style.css dealin) and on the pile. */
.hand.dealing .card.themed { animation: ca-drawn .7s ease-out calc(1100ms + var(--i, 0) * 45ms - var(--el, 0ms)) both; }
.play.land .card.themed { animation: ca-drawn .7s ease-out calc(380ms - var(--el, 0ms)) both; }
@keyframes ca-drawn { 0%, 100% { filter: none; } 35% { filter: brightness(1.35) drop-shadow(0 0 5px #ffd76a); } }
@media (prefers-reduced-motion: reduce) { .card .fx2 *, .card.themed { animation: none !important; } }
${FULL_CSS}`;
