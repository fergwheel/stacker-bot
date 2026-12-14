// QA for the locker-rewards x spectate merge: a watcher has no player id, so only free phrases pass; locked ones are
// refused (padded or not) and never relayed; typed text and emoji still pass; "Go high" is renamed.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import WebSocket from "ws";
import { startServer } from "../server/index.js";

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

test("merge: watcher emote matrix (free passes, renamed, locked and padded-locked refused, none relayed)", async () => {
  const server = await startServer({ botDelayMs: 0 });
  servers.push(server);
  const host = client(server.port), w = client(server.port);
  await Promise.all([host.open, w.open]);
  host.send({ type: "create", name: "host", numPlayers: 4 });
  const { code } = await host.until((m) => m.type === "joined");
  w.send({ type: "spectate", code, name: "wat" });
  await w.until((m) => m.type === "watching");
  const emotes = () => host.msgs.filter((m) => m.type === "emote");
  const errs = () => w.msgs.filter((m) => m.type === "error").length;
  const pass = [["🔥", "🔥"], ["hello there", "hello there"], ["Keep it calm", "Keep it calm"], ["Lay it down", "Lay it down"], ["not calm enough", "not calm enough"], ["Go high", "Lay it down"]];
  for (const [sent, got] of pass) {
    const n = emotes().length;
    w.send({ type: "emote", emoji: sent });
    await host.until((m, i) => m.type === "emote" && emotes().length > n);
    const e = emotes().at(-1);
    assert.equal(e.emoji, got, sent); assert.equal(e.seat, null); assert.equal(e.name, "wat");
    await sleep(1010);
  }
  const relayed = emotes().length;
  const locked = ["drop-sack", "beech", " beech", "beech ", " drop-sack ", "chajo", "cyp", "water", "nudie watch", "  nudie watch"];
  for (const bad of locked) {
    const n = errs();
    w.send({ type: "emote", emoji: bad });
    await w.until(() => errs() === n + 1);
    await sleep(1010);
  }
  await sleep(100);
  assert.equal(emotes().length, relayed, "no locked emote was relayed");
  // a refused locked emote does not eat the 1/s allowance: a free one right after still passes
  w.send({ type: "emote", emoji: "beech" });
  w.send({ type: "emote", emoji: "🔥" });
  await host.until(() => emotes().length === relayed + 1);
  assert.equal(emotes().at(-1).emoji, "🔥");
  // "Go high" padded is plain text (renaming is exact), not a phrase
  await sleep(1010);
  w.send({ type: "emote", emoji: " Go high" });
  await host.until(() => emotes().length === relayed + 2);
  assert.equal(emotes().at(-1).emoji, "Go high");
  w.ws.close(); host.ws.close();
});
