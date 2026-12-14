// QA edge cases for emotes: validator corners, spectator receive/send, non-member send, window reopens after 1 s.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import WebSocket from "ws";
import { isEmote, lastEmote } from "../client/emote.js";
import { startServer } from "../server/index.js";

test("emote edge: validator corners", () => {
  for (const ok of ["👨🏽‍👩🏽‍👧🏽‍👦🏽", "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "1️⃣", "*️⃣", "0️⃣", "🧑‍🤝‍🧑", "🏃🏽‍♀️", "🫶🏿", "✔", "☺"]) assert.ok(isEmote(ok), ok);
  for (const bad of ["🏻", "‍", "️", "😀 ", " 😀", "😀\n", "🇺🇸🇺🇸", "👍🏽👍🏽", "１", "٣", "→", "*", "12", "😀<b>"]) assert.ok(!isEmote(bad), JSON.stringify(bad));
  assert.equal(lastEmote("abc😀"), "😀");
  assert.equal(lastEmote("😀abc"), null);
  assert.equal(lastEmote("a👍🏽"), "👍🏽");
  assert.equal(lastEmote(""), null);
  assert.equal(lastEmote(null), null);
});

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

test("emote edge: spectator receives; stranger cannot send; limit reopens after 1 s; bad emoji does not eat the window", async () => {
  const server = await startServer({ botDelayMs: 0 });
  servers.push(server);
  const host = client(server.port), spec = client(server.port), stranger = client(server.port);
  await Promise.all([host.open, spec.open, stranger.open]);
  stranger.send({ type: "emote", emoji: "😀" });
  await stranger.until((m) => m.type === "error");
  host.send({ type: "create", name: "host", numPlayers: 4 });
  const { code } = await host.until((m) => m.type === "joined");
  spec.send({ type: "spectate", code });
  await spec.until((m) => m.type === "watching");
  host.send({ type: "emote", emoji: "no\npe" }); // rejected: must not start the 1 s window
  await host.until((m) => m.type === "error");
  host.send({ type: "emote", emoji: "🔥" });
  for (const c of [host, spec]) assert.deepEqual(await c.until((m) => m.type === "emote"), { type: "emote", seat: 0, emoji: "🔥" });
  host.send({ type: "emote", emoji: "💧" }); // inside window: dropped, no error
  await sleep(1100);
  host.send({ type: "emote", emoji: "⭐" });
  await spec.until((m) => m.emoji === "⭐");
  assert.deepEqual(spec.msgs.filter((m) => m.type === "emote").map((m) => m.emoji), ["🔥", "⭐"]);
  assert.equal(host.msgs.filter((m) => m.type === "error").length, 1);
  for (const c of [host, spec, stranger]) c.ws.close();
});

// catches: a watcher's emote refused, sent without seat null and its name, not masked, not rate limited, bad input
// relayed, a missing or disallowed name not falling back to "Watcher", watcher typing answered with an error.
test("emote edge: a watcher emotes and talks under its name, seat null; one a second; typing ignored", async () => {
  const server = await startServer({ botDelayMs: 0 });
  servers.push(server);
  const host = client(server.port), spec = client(server.port), anon = client(server.port);
  await Promise.all([host.open, spec.open, anon.open]);
  host.send({ type: "create", name: "host", numPlayers: 4 });
  const { code } = await host.until((m) => m.type === "joined");
  spec.send({ type: "spectate", code, name: "  Sam  " });
  anon.send({ type: "spectate", code, name: "x".repeat(30) });
  await Promise.all([spec.until((m) => m.type === "watching"), anon.until((m) => m.type === "watching")]);
  assert.equal((await host.until((m) => m.type === "lobby" && m.watchers === 2)).watchers, 2);
  spec.send({ type: "typing", on: true });
  spec.send({ type: "emote", emoji: "no\npe" });
  await spec.until((m) => m.type === "error");
  spec.send({ type: "emote", emoji: "you fucking donkey" });
  for (const c of [host, spec, anon]) assert.deepEqual(await c.until((m) => m.type === "emote"), { type: "emote", seat: null, name: "Sam", emoji: "you ****ing donkey" });
  spec.send({ type: "emote", emoji: "💧" }); // inside the window: dropped
  anon.send({ type: "emote", emoji: "🔥" });
  assert.deepEqual(await host.until((m) => m.emoji === "🔥"), { type: "emote", seat: null, name: "Watcher", emoji: "🔥" });
  await sleep(200);
  assert.equal(host.msgs.filter((m) => m.emoji === "💧").length, 0);
  assert.equal(host.msgs.filter((m) => m.type === "typing").length, 0);
  assert.equal(spec.msgs.filter((m) => m.type === "error").length, 1); // the bad emote only, not the typing
  for (const c of [host, spec, anon]) c.ws.close();
});
