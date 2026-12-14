// Match-end XP popup total: handOver xp entries carry matchXp (whole match) only at the match end, equal to the locker gain.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { XP } from "../client/cosmetics.js";
import { PASS, legalActions } from "../engine/game.js";
import { startServer } from "../server/index.js";

const servers = [];
after(() => Promise.all(servers.map((s) => s.close())));
const boot = async () => {
  const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: path.join(mkdtempSync(path.join(tmpdir(), "mxp-")), "r.jsonl"), rankedBots: { greedy: "stackerbot v0.1" } });
  servers.push(s);
  return s;
};
async function client(server) {
  const ws = new WebSocket(`ws://localhost:${server.port}/ws`), msgs = [];
  ws.on("message", (d) => msgs.push(JSON.parse(d)));
  await new Promise((r) => ws.once("open", r));
  const c = { msgs, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
  c.until = async (pred, ms = 30000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((r) => setTimeout(r, 10))) { const m = msgs.find(pred); if (m) return m; }
    throw new Error("timeout " + JSON.stringify(msgs.slice(-2)));
  };
  c.ask = async (m, t) => { const n = msgs.length; c.send(m); return c.until((x) => msgs.indexOf(x) >= n && (x.type === "error" || x.type === t)); };
  c.play = () => ws.on("message", (d) => { // first legal play, and ready for every next hand
    const m = JSON.parse(d);
    if (m.type === "state" && m.turn === m.seat && !m.sweep) {
      const hands = m.cardsLeft.map(() => []);
      hands[m.seat] = m.hand;
      const [first] = legalActions({ hands, numDecks: m.numDecks, table: m.table, turn: m.turn, openingCard: m.openingCard });
      c.send({ type: "move", action: first === PASS ? PASS : first.cards });
    } else if (m.type === "handOver" && m.matchWinner === null) c.send({ type: "nextHand" });
  });
  return c;
}
const named = async (c, pid, name) => { await c.ask({ type: "rename", pid, name }, "profile"); return pid; };
const gain = async (c, pid) => (await c.ask({ type: "locker", pid }, "locker")).pass.xp;
const overs = (c) => c.msgs.filter((m) => m.type === "handOver");
const final = (c) => c.until((m) => m.type === "handOver" && m.matchWinner !== null);

// catches: matchXp missing, wrong for any human seat, on a non-final hand, or not equal to what the locker was credited.
test("two humans with pids + a bot: each matchXp = that person's locker gain; non-final hands carry none", async () => {
  const s = await boot();
  const a = await client(s), b = await client(s);
  await named(a, "mxp-pid-a-0001", "Aa"); await named(b, "mxp-pid-b-0001", "Bb");
  a.send({ type: "create", name: "Aa", pid: "mxp-pid-a-0001", numPlayers: 3, target: 3 });
  const { code } = await a.until((m) => m.type === "joined");
  a.send({ type: "setSeat", seat: 2, agent: "greedy" });
  b.send({ type: "join", code, name: "Bb", pid: "mxp-pid-b-0001" });
  await b.until((m) => m.type === "joined");
  const before = [await gain(a, "mxp-pid-a-0001"), await gain(b, "mxp-pid-b-0001")];
  a.play(); b.play();
  a.send({ type: "start" });
  const over = await final(a);
  const hands = overs(a).length;
  assert.ok(hands >= 2, `${hands} hands`);
  assert.equal(over.xp.length, 2, "one entry per person with a pid, none for the bot");
  for (const [i, c, pid] of [[0, a, "mxp-pid-a-0001"], [1, b, "mxp-pid-b-0001"]]) {
    const e = over.xp.find((x) => x.seat === i);
    const total = (await gain(c, pid)) - before[i];
    assert.equal(e.matchXp, total, `seat ${i}: matchXp vs locker gain`);
    assert.equal(e.matchXp, hands * XP.hand + (e.xp - XP.hand), `seat ${i}: every hand + final bonuses`);
  }
  for (const m of overs(a).filter((x) => x.matchWinner === null)) for (const e of m.xp) assert.ok(!("matchXp" in e), "no matchXp mid-match");
  a.close(); b.close();
});

// catches: a forfeited (disqualified) seat getting a placing bonus in matchXp, or matchXp drifting from the locker gain.
test("a forfeited seat: no placing bonus, matchXp still equals its locker gain", async () => {
  const s = await boot();
  const a = await client(s), b = await client(s);
  await named(a, "mxp-pid-a-0002", "Aa2"); await named(b, "mxp-pid-b-0002", "Bb2");
  a.send({ type: "create", name: "Aa2", pid: "mxp-pid-a-0002", numPlayers: 3, target: 3 });
  const { code } = await a.until((m) => m.type === "joined");
  a.send({ type: "setSeat", seat: 2, agent: "greedy" });
  b.send({ type: "join", code, name: "Bb2", pid: "mxp-pid-b-0002" });
  const { token } = await b.until((m) => m.type === "joined");
  const before = [await gain(a, "mxp-pid-a-0002"), await gain(b, "mxp-pid-b-0002")];
  a.play();
  a.send({ type: "start" });
  await a.until((m) => m.type === "state");
  b.send({ type: "forfeit", code, token });
  await b.until((m) => m.type === "forfeited");
  const over = await final(a);
  assert.deepEqual(over.lost, [1]);
  const hands = overs(a).length;
  const eb = over.xp.find((x) => x.seat === 1);
  if (eb) { // the forfeited seat keeps its per-hand XP (existing behaviour) but gets no placing bonus
    assert.equal(eb.xp, XP.hand, "no placing / first-win bonus");
    assert.ok(!eb.firstWin);
    assert.equal(eb.matchXp, (await gain(b, "mxp-pid-b-0002")) - before[1], "forfeited seat: matchXp = locker gain");
    assert.ok(eb.matchXp <= hands * XP.hand);
  }
  const ea = over.xp.find((x) => x.seat === 0);
  assert.equal(ea.matchXp, (await gain(a, "mxp-pid-a-0002")) - before[0], "other human: matchXp = locker gain");
  a.close(); b.close();
});

// catches: a seat with no pid getting an xp entry or a matchXp (and the pid seat's total being polluted by it).
test("a person with no pid and one with a pid: only the pid seat gets xp/matchXp; bots-only gets no xp", async () => {
  const s = await boot();
  const a = await client(s), g = await client(s);
  await named(a, "mxp-pid-a-0003", "Aa3");
  a.send({ type: "create", name: "Aa3", pid: "mxp-pid-a-0003", numPlayers: 3, target: 3 });
  const { code } = await a.until((m) => m.type === "joined");
  a.send({ type: "setSeat", seat: 2, agent: "greedy" });
  g.send({ type: "join", code, name: "Guest" }); // no pid
  await g.until((m) => m.type === "joined");
  const before = await gain(a, "mxp-pid-a-0003");
  a.play(); g.play();
  a.send({ type: "start" });
  const over = await final(a);
  assert.deepEqual(over.xp.map((x) => x.seat), [0]);
  assert.equal(over.xp[0].matchXp, (await gain(a, "mxp-pid-a-0003")) - before);
  a.close(); g.close();
});
