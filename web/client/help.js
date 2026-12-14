// The "?" help button: a small round button that opens a native popover in the panel style (extras.css .vq, .vpop).
// Explanatory text lives behind one of these instead of sitting on the page. Loads in Node too (review.js tests).
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// id: unique on the page. title: the popover's heading. lines: its paragraphs. label: the button's accessible name.
// Returns [button, popover]: put the button where the text was, and the popover outside any container whose span or
// div rules would restyle it (it shows in the top layer, so where it sits in the page doesn't move it).
export function helpTip(id, title, lines, label = `About ${title.toLowerCase()}`) {
  const btn = `<button class="vq" type="button" popovertarget="${id}" aria-label="${esc(label)}">?</button>`;
  const pop = `<div id="${id}" class="panel vpop" popover><h3>${esc(title)}</h3>${lines.map((t) => `<p>${esc(t)}</p>`).join("")}`
    + `<button class="btn ghost" type="button" popovertarget="${id}" popovertargetaction="hide">Got it</button></div>`;
  return [btn, pop];
}
