// Edge cases for the bomb-animation / table-deck / personal-background merge: junk bomb values, a host with a
// half-owned deck, and a guest's own look never leaking into the host's or the table's.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

register("./qa-ui-hooks.mjs", import.meta.url); // cosmetics.js's neighbours import "/engine/..." as the browser does
const { cleanBomb } = await import("../client/cosmetics.js");
const { openLocker } = await import("../server/locker.js");
const { startServer } = await import("../server/index.js");

const tmp = () => path.join(mkdtempSync(path.join(tmpdir(), "pr7-edges-")), "l.jsonl");
const servers = [];
after(() => Promise.all(servers.map((s) => s.close())));
async function client(server) {
  const ws = new WebSocket(`ws://localhost:${server.port}/ws`);
  const msgs = [];
  ws.on("message", (d) => msgs.push(JSON.parse(d)));
  await new Promise((r) => ws.once("open", r));
  const c = { msgs, send: (m) => ws.send(JSON.stringify(m)), close: () => ws.close() };
  c.until = async (f, from = 0) => { for (let i = 0; i < 400; i++) { const h = msgs.slice(from).find(f); if (h) return h; await new Promise((r) => setTimeout(r, 10)); } throw new Error("timeout"); };
  c.ask = (m, t) => { const from = msgs.length; c.send(m); return c.until((x) => x.type === "error" || x.type === t, from); };
  return c;
}
const open = (id, items) => JSON.stringify({ type: "open", id, tier: "epic", items }) + "\n";

// catches: a junk, inherited-key or unowned bomb id slipping through the owner check and reaching the table.
test("cleanBomb: only an owned, real bomb id survives; everything else is Normal", () => {
  const owned = new Set(["bomb:nuke"]);
  assert.equal(cleanBomb("nuke", owned), "nuke");
  assert.equal(cleanBomb("normal", new Set()), "normal", "Normal needs no ownership");
  for (const junk of ["crack", "milk", "__proto__", "constructor", "toString", "hasOwnProperty", "", " nuke", "NUKE", "nuke ", null, undefined, 5, true, ["nuke"], { nuke: 1 }]) {
    assert.equal(cleanBomb(junk, owned), "normal", `junk: ${JSON.stringify(junk)}`);
  }
});

// catches: a junk bomb id written to the locker file, or lost/changed when the file is replayed on restart.
test("locker: junk bomb ids are never written as the pick, and a restart replays the last real one", () => {
  const file = tmp(), A = "edge-pid-aaaaa1";
  writeFileSync(file, open(A, ["bomb:nuke", "bomb:crack"]));
  let l = openLocker(file);
  l.setLook(A, null, null, null, "crack");
  l.setLook(A, null, null, null, "__proto__");
  assert.equal(l.bombOf(A), "normal");
  l.setLook(A, null, null, null, "nuke");
  l.setLook(A, null, null, null, { toString: "x" });
  assert.equal(l.bombOf(A), "normal", "an object is not an id");
  l.setLook(A, null, null, null, "crack");
  assert.equal(openLocker(file).bombOf(A), "crack", "after a restart");
  assert.equal(openLocker(file).bombOf(undefined), "normal");
  assert.equal(openLocker(file).bombOf({}), "normal");
});

// catches: lobby.deck following the wrong person (a guest, or a host with only some suits) or a background leaking onto the table.
test("server: lobby.deck is the host's complete deck only; a guest's deck and backgrounds never reach the table", async () => {
  const lockerFile = tmp(), H = "edge-host-00001", G = "edge-guest-0001";
  const animals = [0, 1, 2, 3].map((s) => `deck:animals:${s}`);
  writeFileSync(lockerFile, open(H, [...animals.slice(0, 3), "bg:beach"]) + open(G, [...animals, "deck:places:0", "bg:rooftop"]));
  const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: tmp(), lockerFile });
  servers.push(s);
  const h = await client(s), g = await client(s);
  // host owns 3 of 4 suits: wearing the deck asks for it but the locker refuses, so the table stays classic
  const hostLocker = await h.ask({ type: "setLook", pid: H, cards: { 0: "animals", 1: "animals", 2: "animals", 3: "animals" }, bg: "beach" }, "locker");
  assert.equal(hostLocker.bg, "beach");
  assert.ok(Object.values(hostLocker.cards).every((c) => !c), "an incomplete suit set is not wearable");
  await h.ask({ type: "rename", pid: H, name: "EdgeHost" }, "profile");
  await g.ask({ type: "rename", pid: G, name: "EdgeGuest" }, "profile");
  const guestLocker = await g.ask({ type: "setLook", pid: G, cards: { 0: "animals", 1: "animals", 2: "animals", 3: "animals" }, bg: "rooftop" }, "locker");
  assert.equal(guestLocker.bg, "rooftop");
  const joined = await h.ask({ type: "create", name: "EdgeHost", pid: H, numPlayers: 3, target: 1 }, "joined");
  g.send({ type: "join", code: joined.code, name: "EdgeGuest", pid: G });
  const both = await g.until((m) => m.type === "lobby" && m.seats.filter((x) => x.kind === "human").length === 2);
  assert.equal(both.deck, null, "the guest's complete deck is not the table's");
  assert.equal("bg" in both, false, "the lobby carries no background");
  // the host's own locker is untouched by the guest's background
  assert.equal((await h.ask({ type: "locker", pid: H }, "locker")).bg, "beach");
  h.close(); g.close();
});

// catches: the host's complete deck not reaching a guest's lobby, or the guest's pick of background changing it.
test("server: the host's complete deck is the table's for the guest too", async () => {
  const lockerFile = tmp(), H = "edge-host-00002", G = "edge-guest-0002";
  const animals = [0, 1, 2, 3].map((s) => `deck:animals:${s}`);
  writeFileSync(lockerFile, open(H, animals) + open(G, ["bg:rooftop"]));
  const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: tmp(), lockerFile });
  servers.push(s);
  const h = await client(s), g = await client(s);
  await h.ask({ type: "setLook", pid: H, cards: { 0: "animals", 1: "animals", 2: "animals", 3: "animals" } }, "locker");
  await h.ask({ type: "rename", pid: H, name: "EdgeHostB" }, "profile");
  await g.ask({ type: "rename", pid: G, name: "EdgeGuestB" }, "profile");
  const joined = await h.ask({ type: "create", name: "EdgeHostB", pid: H, numPlayers: 3, target: 1 }, "joined");
  g.send({ type: "join", code: joined.code, name: "EdgeGuestB", pid: G });
  const both = await g.until((m) => m.type === "lobby" && m.seats.filter((x) => x.kind === "human").length === 2);
  assert.deepEqual(Object.values(both.deck ?? {}), ["animals", "animals", "animals", "animals"]);
  const from = g.msgs.length;
  await g.ask({ type: "setLook", pid: G, bg: "rooftop" }, "locker");
  await new Promise((r) => setTimeout(r, 100));
  for (const m of g.msgs.slice(from).filter((x) => x.type === "lobby")) assert.deepEqual(Object.values(m.deck ?? {}), ["animals", "animals", "animals", "animals"]);
  h.close(); g.close();
});
