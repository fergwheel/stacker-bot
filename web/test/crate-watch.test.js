// Watched crates: an Epic or Legendary opening is announced to everyone else online, and the opener's result and the
// watchers' spin both wait out the window, carrying the same item and seed. A Common one is neither announced nor held.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { startServer } from "../server/index.js";

const servers = [];
after(() => Promise.all(servers.map((s) => s.close())));
const OPENER = "opener-pid-1234", WATCHER = "watcher-pid-1234";
async function client(server, pid) {
  const ws = new WebSocket(`ws://localhost:${server.port}/ws`);
  const msgs = [];
  ws.on("message", (d) => msgs.push({ at: Date.now(), ...JSON.parse(d) }));
  await new Promise((r) => ws.once("open", r));
  const send = (m) => ws.send(JSON.stringify({ pid, ...m }));
  const wait = async (type, from = 0) => {
    for (let i = 0; i < 300; i++) {
      const hit = msgs.slice(from).find((x) => x.type === type || x.type === "error");
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error("no " + type);
  };
  send({ type: "friends" }); // identifies the socket: it is online now
  await wait("friends");
  return { msgs, send, wait, close: () => ws.close() };
}

// catches: watchers never told, told without a window, a spin whose item or seed differs from the opener's, the
// opener hearing their own announcement, or a Common crate held back.
test("server: an Epic opening is announced, held for the window, and spun with the same item and seed for watchers", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "watch-"));
  const lockerFile = path.join(dir, "locker.jsonl");
  writeFileSync(lockerFile, ["epic", "common"].map((tier) => JSON.stringify({ type: "crate", id: OPENER, tier, t: 1 })).join("\n") + "\n");
  const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: path.join(dir, "r.jsonl"), lockerFile, crateWatchMs: 300 });
  servers.push(s);
  const opener = await client(s, OPENER), watcher = await client(s, WATCHER);

  const sent = Date.now(), mark = opener.msgs.length;
  opener.send({ type: "openCrate", tier: "epic" });
  const watch = await watcher.wait("crateWatch");
  assert.equal(watch.tier, "epic");
  assert.equal(watch.in, 300);
  assert.equal(typeof watch.from, "string");
  assert.ok(watch.look && typeof watch.look === "object", "the opener's look, for the avatar");
  assert.ok(watch.at - sent < 250, "announced at once");
  const reply = await opener.wait("locker", mark), spin = await watcher.wait("crateSpin");
  assert.ok(reply.at - sent >= 290, "the opener's result waits out the window");
  assert.equal(spin.id, watch.id);
  assert.equal(spin.item, reply.opened.items[0]);
  assert.equal(spin.seed, reply.opened.seed);
  assert.ok(Number.isInteger(spin.seed));
  assert.equal(reply.crates.epic, 0, "written before anyone sees it");
  assert.ok(!opener.msgs.some((m) => m.type === "crateWatch" || m.type === "crateSpin"), "not to the opener");

  const t0 = Date.now(), before = watcher.msgs.length, m2 = opener.msgs.length;
  opener.send({ type: "openCrate", tier: "common" });
  const common = await opener.wait("locker", m2);
  assert.ok(common.at - t0 < 250, "a Common crate is not held");
  assert.ok(Number.isInteger(common.opened.seed));
  await new Promise((r) => setTimeout(r, 400));
  assert.ok(!watcher.msgs.slice(before).some((m) => m.type === "crateWatch"), "a Common crate is not announced");
  opener.close(); watcher.close();
});
