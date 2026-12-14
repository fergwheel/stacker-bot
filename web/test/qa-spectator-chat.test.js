// QA edges for the spectator count + watcher chat: server input handling and the render of the badge / bubble.
import assert from "node:assert/strict";
import { register } from "node:module";
import { after, test } from "node:test";
import WebSocket from "ws";
import { startServer } from "../server/index.js";

register("./qa-ui-hooks.mjs", import.meta.url);
const { tableHtml, lobbyHtml } = await import("../client/render.js");

const servers = [];
after(() => Promise.all(servers.map((s) => s.close())));
function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), msgs = [];
  ws.on("message", (d) => msgs.push(JSON.parse(d)));
  const until = (pred, ms = 5000) => new Promise((res, rej) => {
    const t0 = Date.now(), tick = () => { const m = msgs.find(pred); if (m) return res(m); if (Date.now() - t0 > ms) return rej(new Error("timeout")); setTimeout(tick, 10); };
    tick();
  });
  return { ws, msgs, until, send: (m) => ws.send(JSON.stringify(m)), open: new Promise((r) => ws.once("open", r)) };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("watcher server edges: name types and bounds, non-string emoji, leave and close drop the count, seated socket cannot spectate", async () => {
  const server = await startServer({ botDelayMs: 0 });
  servers.push(server);
  const host = client(server.port), a = client(server.port), b = client(server.port), c = client(server.port), d = client(server.port);
  await Promise.all([host.open, a.open, b.open, c.open, d.open]);
  host.send({ type: "create", name: "host", numPlayers: 4 });
  const { code } = await host.until((m) => m.type === "joined");
  host.send({ type: "spectate", code });
  await host.until((m) => m.type === "error" && /already/i.test(m.message ?? m.error ?? JSON.stringify(m)));
  a.send({ type: "spectate", code, name: "x".repeat(24) }); // boundary: allowed
  b.send({ type: "spectate", code, name: "x".repeat(25) }); // too long: Watcher
  c.send({ type: "spectate", code, name: { evil: 1 } }); // wrong type: Watcher
  d.send({ type: "spectate", code, name: "   " }); // blank: Watcher
  for (const w of [a, b, c, d]) await w.until((m) => m.type === "watching");
  await host.until((m) => m.type === "lobby" && m.watchers === 4);
  for (const [w, label] of [[a, "x".repeat(24)], [b, "Watcher"], [c, "Watcher"], [d, "Watcher"]]) {
    w.send({ type: "emote", emoji: "🔥" });
    const e = await host.until((m) => m.type === "emote" && m.name === label);
    assert.equal(e.seat, null);
    await sleep(1010);
  }
  // non-string / empty emoji are refused with an error, never relayed, and don't crash the socket
  for (const bad of [5, null, { a: 1 }, ["x"], "", "   ", "a".repeat(61)]) {
    const before = a.msgs.filter((m) => m.type === "error").length;
    a.send({ type: "emote", emoji: bad });
    await sleep(60);
    assert.equal(a.msgs.filter((m) => m.type === "error").length, before + 1, JSON.stringify(bad));
  }
  a.send({ type: "emote" }); // missing field
  await sleep(60);
  assert.equal(a.ws.readyState, WebSocket.OPEN);
  // markup is relayed as text (client escapes); a free phrase passes; a locked phrase or picture is refused (a watcher
  // has no player id to own one)
  await sleep(1010);
  a.send({ type: "emote", emoji: "<img src=x onerror=1>" });
  assert.equal((await host.until((m) => m.emoji === "<img src=x onerror=1>")).name, "x".repeat(24));
  await sleep(1010);
  a.send({ type: "emote", emoji: "Keep it calm" });
  await host.until((m) => m.emoji === "Keep it calm");
  await sleep(1010);
  const errs = () => a.msgs.filter((x) => x.type === "error").length;
  let n = errs();
  for (const locked of ["drop-sack", " beech", "Go high"]) {
    if (locked === "Go high") { await sleep(1010); a.send({ type: "emote", emoji: locked }); await host.until((m) => m.emoji === "Lay it down"); continue; } // renamed to a free phrase
    a.send({ type: "emote", emoji: locked });
    await a.until(() => errs() === n + 1);
    n++;
  }
  assert.ok(!host.msgs.some((m) => m.type === "emote" && (m.emoji === "drop-sack" || m.emoji.trim?.() === "beech")));
  // leaving or closing lowers the count
  a.send({ type: "leave" });
  await host.until((m) => m.type === "lobby" && m.watchers === 3);
  a.send({ type: "emote", emoji: "🔥" }); // no longer a watcher or seated
  await a.until(() => errs() === n + 1);
  b.ws.close();
  await host.until((m) => m.type === "lobby" && m.watchers === 2);
  for (const w of [host, a, b, c, d]) w.ws.close();
});

test("watcher count and bubble render: badge hidden at 0, plural-free text, escaped name, custom picture, lobby and table (8 seats)", () => {
  const seats = (n) => Array.from({ length: n }, (_, i) => ({ kind: i === 0 ? "human" : "bot", name: i === 0 ? "Host" : `Bot${i}`, connected: true, agent: null }));
  const lobby = (n, extra) => ({ code: "ABCD", phase: "play", host: 0, numPlayers: n, numDecks: 1, target: 6, moveSecs: 30, botWait: "3-5", rated: false, scores: Array(n).fill(0), seats: seats(n), ...extra });
  const st = (n) => ({ seat: 0, turn: 0, hand: ["3c"], hands: null, table: null, tableSeat: null, finishOrder: [], passed: Array(n).fill(false), cardsLeft: Array(n).fill(13), history: [], timeLeft: null });
  const t = (n, extra, e) => tableHtml({ lobby: lobby(n, extra), st: st(n), selected: new Set(), canPlay: true, canPass: false, ...(e ? { emotes: e } : {}) });
  assert.doesNotMatch(t(4, { watchers: 0 }), /class="watchers"/);
  assert.doesNotMatch(t(4, {}), /class="watchers"/);
  assert.match(t(8, { watchers: 1 }), /<div class="ring" data-n="8"[^>]*><div class="watchers"><span class="wcount" role="status">👁 1 watching<\/span><\/div>/);
  const bub = t(8, { watchers: 3 }, { null: { emoji: "<b>hi</b>", name: "<i>Sam</i>", el: 100 } });
  assert.match(bub, /<b>&lt;i&gt;Sam&lt;\/i&gt;<\/b> &lt;b&gt;hi&lt;\/b&gt;/);
  assert.doesNotMatch(bub, /<i>Sam<\/i>/);
  assert.match(bub, /👁 3 watching/);
  // bubble with no count (count raced to 0) still renders
  assert.match(t(4, { watchers: 0 }, { null: { emoji: "🔥", name: "Sam", el: 0 } }), /class="wsay"/);
  assert.match(t(4, { watchers: 2 }, { null: { emoji: "drop-sack", name: "Sam", el: 0 } }), /class="wsay"[^>]*><b>Sam<\/b> <img src=/);
  // a seated player's emote (seat 1) still floats over the pod, not in the watcher bubble
  const seated = t(4, { watchers: 1 }, { 1: { emoji: "🔥", el: 0 } });
  assert.doesNotMatch(seated, /class="wsay"/);
  assert.match(seated, /class="emote/);
  // chat button present for a watcher (no seat) on table and lobby
  const w = tableHtml({ lobby: lobby(4, { watchers: 1 }), st: { ...st(4), seat: null, hands: [["3c"], ["4c"], ["5c"], ["6c"]] }, selected: new Set(), canPlay: false, canPass: false, watch: { view: 0, you: null } });
  assert.match(w, /class="mchat"/);
  assert.match(w, /class="emotebtn"/);
  const lob = lobbyHtml({ lobby: lobby(4, { phase: "lobby", watchers: 2 }), seat: null, agents: [], models: [], link: "x", pending: false });
  assert.match(lob, /👁 2 watching/);
  assert.match(lob, /data-act="emote"/);
});
