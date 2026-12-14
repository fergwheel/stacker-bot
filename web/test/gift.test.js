// The one-time gift (startServer's gift option): every player code gets its crates on its next locker ask, exactly
// once, kept across a restart; the reply carries gift so the browser can show its popup.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import WebSocket from "ws";

import { startServer } from "../server/index.js";

const servers = [];
const GIFT = { key: "test-gift", crates: ["common", "rare", "epic"], title: "A gift", message: "Thanks <b>." };
const boot = async (lockerFile) => { const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: null, lockerFile, crateRandom: () => 0, gift: GIFT }); servers.push(s); return s; };
after(() => Promise.all(servers.map((s) => s.close())));
async function ask(server, m) {
  const ws = new WebSocket(`ws://localhost:${server.port}/ws`);
  await new Promise((r) => ws.once("open", r));
  const reply = new Promise((r) => ws.on("message", (d) => { const x = JSON.parse(d); if (x.type === "locker" || x.type === "error") r(x); }));
  ws.send(JSON.stringify(m));
  const x = await reply;
  ws.close();
  return x;
}

test("gift: crates once per pid on the locker ask, not on other locker messages, remembered after a restart", async () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "gift-")), "lockers.jsonl");
  const s = await boot(file);
  const A = "gift-pid-0001", B = "gift-pid-0002";
  assert.equal((await ask(s, { type: "openCrate", pid: A, tier: "rare" })).type, "error", "openCrate as a first message grants nothing");
  const a = await ask(s, { type: "locker", pid: A });
  assert.deepEqual(a.gift, { title: GIFT.title, message: GIFT.message, crates: GIFT.crates });
  assert.equal(a.daily, "common", "the daily crate still comes alongside");
  assert.deepEqual(a.crates, { common: 2, rare: 1, epic: 1, legendary: 0 });
  const again = await ask(s, { type: "locker", pid: A });
  assert.equal("gift" in again, false, "only once");
  assert.deepEqual(again.crates, a.crates);
  assert.deepEqual((await ask(s, { type: "locker", pid: B })).crates, { common: 2, rare: 1, epic: 1, legendary: 0 }, "another pid gets its own");
  const s2 = await boot(file);
  const back = await ask(s2, { type: "locker", pid: A });
  assert.equal("gift" in back, false, "a restart remembers the gift was given");
  assert.deepEqual(back.crates, a.crates);
});

test("gift: off unless the server is given one", async () => {
  const s = await startServer({ botDelayMs: 0, models: [], gamesFile: null, resultsFile: null, lockerFile: null });
  servers.push(s);
  const r = await ask(s, { type: "locker", pid: "gift-pid-0003" });
  assert.equal("gift" in r, false);
  assert.equal(Object.values(r.crates).reduce((x, y) => x + y, 0), 1, "the daily crate only");
});
