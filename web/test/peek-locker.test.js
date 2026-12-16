// Someone else's Locker: the `player` reply carries what they own and wear (never crates, fragments, pass or scene),
// the Player page links to it, and a table made without botWait gets the 1 s default.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { register } from "node:module";
import WebSocket from "ws";

import { startServer } from "../server/index.js";

register("./qa-ui-hooks.mjs", import.meta.url);
const { profileHtml } = await import("../client/render.js");

const tmp = () => path.join(mkdtempSync(path.join(tmpdir(), "peek-")), "r.jsonl");
const servers = [];
after(() => Promise.all(servers.map((s) => s.close())));
async function client(server) {
  const ws = new WebSocket(`ws://localhost:${server.port}/ws`);
  const msgs = [];
  ws.on("message", (d) => msgs.push(JSON.parse(d)));
  await new Promise((r) => ws.once("open", r));
  return {
    ws,
    async ask(m, t) {
      const from = msgs.length;
      ws.send(JSON.stringify(m));
      for (let i = 0; i < 300; i++) {
        const hit = msgs.slice(from).find((x) => x.type === "error" || x.type === t);
        if (hit) return hit;
        await new Promise((r) => setTimeout(r, 10));
      }
      throw new Error("no reply " + JSON.stringify(m));
    },
  };
}

test("player reply: their look, deck, bomb and unlocks; none of their crates, fragments, pass, scene or pid", async () => {
  const s = await startServer({ botDelayMs: 0, models: [], resultsFile: tmp(), gamesFile: tmp(), crateRandom: () => 0 });
  servers.push(s);
  const a = await client(s), b = await client(s);
  await a.ask({ type: "rename", pid: "peek-pid-a", name: "Ada" }, "profile");
  await a.ask({ type: "locker", pid: "peek-pid-a" }, "locker"); // the daily crate
  const opened = await a.ask({ type: "openCrate", pid: "peek-pid-a", tier: "common" }, "locker");
  await a.ask({ type: "setLook", pid: "peek-pid-a", look: { base: "custom", eyes: "happy" } }, "locker");
  const p = await b.ask({ type: "player", name: "Ada" }, "player");
  assert.deepEqual(Object.keys(p.locker).sort(), ["bomb", "cards", "look", "owned", "picked"]);
  assert.equal(p.locker.look.eyes, "happy");
  assert.deepEqual(p.locker.owned, opened.owned);
  assert.ok(!JSON.stringify(p).includes("peek-pid-a"));
  assert.equal((await b.ask({ type: "player", name: "Nobody" }, "player")).missing, true);
  a.ws.close(); b.ws.close();
});

test("create without botWait: bots think 1 s", async () => {
  const s = await startServer({ botDelayMs: 0, models: [], resultsFile: tmp(), gamesFile: tmp() });
  servers.push(s);
  const c = await client(s);
  assert.equal((await c.ask({ type: "create", name: "Q", numPlayers: 3 }, "lobby")).botWait, "1");
  c.ws.close();
});

test("Player page: their avatar and a Locker button open #locker=NAME; no locker (a bot) shows neither", () => {
  const base = { name: "Ada", ask: "Ada", rating: null, rated: { matches: 0, wins: 0 }, recent: [], picks: { moves: 0, best: 0 }, value: null, medals: [] };
  const h = profileHtml({ ...base, locker: { owned: [], look: { base: "custom" }, cards: {}, bomb: "normal", picked: true } }, null);
  assert.match(h, /class="pbadge" href="#locker=Ada"/);
  assert.match(h, /class="btn plocker" href="#locker=Ada">Locker/);
  assert.doesNotMatch(profileHtml({ ...base, locker: null }, null), /#locker/);
});
