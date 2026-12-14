// QA edge cases for the forced-pass hold: the person passes during the hold; a staged table with empty history.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { card } from "../engine/cards.js";
import { startServer } from "../server/index.js";

const dir = mkdtempSync(join(tmpdir(), "qa-fpe-"));
const servers = [];
const boot = async (botDelayMs) => {
  const s = await startServer({ port: 0, botDelayMs, models: [], resultsFile: join(dir, `r${servers.length}.json`), gamesFile: join(dir, `g${servers.length}.json`) });
  servers.push(s);
  return s;
};
after(() => Promise.all(servers.map((s) => s.close())));
class C {
  constructor(server) {
    this.msgs = [];
    this.ws = new WebSocket(`ws://localhost:${server.port}/ws`);
    this.ws.on("message", (d) => this.msgs.push({ ...JSON.parse(d), _t: Date.now() }));
    this.opened = new Promise((r) => this.ws.once("open", r));
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  async waitFor(pred, { from = 0, ms = 8000 } = {}) {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 10))) {
      const hit = this.msgs.slice(from).find(pred);
      if (hit) return hit;
    }
    throw new Error("timeout; last " + JSON.stringify(this.msgs.slice(-2).map(({ hand, hands, ...m }) => m)));
  }
}
const sc = (n, hands, o = {}) => ({ numPlayers: n, hands, turn: 0, table: null, tableSeat: null, passed: Array(n).fill(false), finishOrder: [], openingCard: null, ...o });

// catches: the hold skipped once anyone passes (it used to wait only when the last move was a play), so a queued
// pass or auto-pass let the rest of the chain end the trick at once and the pair was never seen.
const passDuringHold = (passAfter) => async () => {
  const D = 1000;
  const server = await boot(D);
  const pair = [card(4, 0), card(4, 1)];
  // p's three singles can't beat the pair but card count doesn't rule it out, so only p's own pass moves on.
  const scenario = sc(4, [[...pair, card(9, 0)], [card(6, 0), card(7, 0), card(8, 0)], [card(3, 0)], [card(5, 0)]]);
  const h = new C(server);
  await h.opened;
  h.send({ type: "create", name: "host", target: 6, scenario });
  const { code } = await h.waitFor((m) => m.type === "joined");
  const p = new C(server);
  await p.opened;
  p.send({ type: "join", code, name: "p1" });
  await p.waitFor((m) => m.type === "joined");
  h.send({ type: "setSeat", seat: 2, agent: "greedy" });
  h.send({ type: "setSeat", seat: 3, agent: "greedy" });
  h.send({ type: "start" });
  await h.waitFor((m) => m.type === "state" && m.turn === 0);
  const from = h.msgs.length;
  h.send({ type: "move", action: pair });
  const seen = await h.waitFor((m) => m.type === "state" && m.table?.cards.length === 2, { from });
  await p.waitFor((m) => m.type === "state" && m.turn === 1 && m.table);
  await new Promise((r) => setTimeout(r, passAfter));
  p.send({ type: "move", action: "pass" });
  const back = await h.waitFor((m) => m.type === "state" && m.turn === 0 && m.table === null, { from, ms: 4000 });
  const shown = back._t - seen._t;
  assert.ok(shown >= 1.5 * D - 50 && shown < 1.5 * D + 500, `the pair should stay up one hold from when it landed (was up ${shown}ms)`);
  // Host leads again (a person passed, the rest were forced): the history holds exactly one pass per seat.
  const hist = back.history;
  assert.deepEqual(hist.map((e) => [e.seat, e.action === "pass" ? "pass" : "play"]), [[0, "play"], [1, "pass"], [2, "pass"], [3, "pass"]]);
};
test("person passes themselves during the hold: the trick still ends one hold after the play, one pass per seat", passDuringHold(400));
test("person passes the instant their turn comes (a queued pass): the play still stays up one hold", passDuringHold(0));

test("staged table with EMPTY history and a forced seat: no crash, seat is passed after one hold", async () => {
  const D = 400;
  const server = await boot(D);
  const scenario = sc(3, [[card(0, 0)], [card(2, 0), card(2, 1), card(2, 2)], [card(3, 0), card(3, 1)]], { turn: 0, table: [card(4, 0), card(4, 1)], tableSeat: 2 });
  const h = new C(server);
  await h.opened;
  h.send({ type: "create", name: "host", target: 6, scenario });
  await h.waitFor((m) => m.type === "joined");
  h.send({ type: "setSeat", seat: 1, agent: "greedy" });
  h.send({ type: "setSeat", seat: 2, agent: "greedy" });
  h.send({ type: "start" });
  const t0 = Date.now();
  // seat 0 has 1 card vs a pair -> forced; seat 1 (3 cards) is not forced and takes the turn.
  const s = await h.waitFor((m) => m.type === "state" && m.turn !== 0, { ms: 4000 });
  assert.equal(s.turn, 1);
  assert.ok(Date.now() - t0 < 4000);
  assert.ok(servers[servers.length - 1].port > 0); // still serving
});

// catches: the hold measured from the trick's first play instead of the newest one (playedAt not reset on a later play).
test("a second play by a person resets the hold: the forced chain waits one hold from the NEWEST play", async () => {
  const D = 1000;
  const server = await boot(D);
  const pair = [card(4, 0), card(4, 1)], higher = [card(5, 0), card(5, 1)];
  const scenario = sc(4, [[...pair, card(9, 0)], [...higher, card(8, 0), card(10, 0), card(11, 0)], [card(3, 0)], [card(6, 0)]]);
  const h = new C(server);
  await h.opened;
  h.send({ type: "create", name: "host", target: 6, scenario });
  const j = await h.waitFor((m) => m.type === "joined");
  const p = new C(server);
  await p.opened;
  p.send({ type: "join", code: j.code, name: "p" });
  await p.waitFor((m) => m.type === "joined");
  h.send({ type: "setSeat", seat: 2, agent: "greedy" });
  h.send({ type: "setSeat", seat: 3, agent: "greedy" });
  h.send({ type: "start" });
  await h.waitFor((m) => m.type === "state" && m.turn === 0);
  const from = h.msgs.length;
  h.send({ type: "move", action: pair });
  await p.waitFor((m) => m.type === "state" && m.turn === 1 && m.table); // seat 1 is not forced: 5 cards vs a pair
  await new Promise((r) => setTimeout(r, 1200)); // later than 1.5 s - 1.2 s would leave 0.3 s if measured from the first play
  p.send({ type: "move", action: higher });
  const second = await h.waitFor((m) => m.type === "state" && m.table?.cards.some((c) => higher.includes(c)), { from });
  const back = await h.waitFor((m) => m.type === "state" && m.turn === 1 && m.table === null, { from, ms: 4000 });
  const shown = back._t - second._t;
  assert.ok(shown >= 1.5 * D - 50 && shown < 1.5 * D + 500, `the second pair should stay up one hold from its own landing (was up ${shown}ms)`);
  assert.deepEqual(back.history.map((e) => [e.seat, e.action === "pass" ? "pass" : "play"]), [[0, "play"], [1, "play"], [2, "pass"], [3, "pass"], [0, "pass"]]);
});
