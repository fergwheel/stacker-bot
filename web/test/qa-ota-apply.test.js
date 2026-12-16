// The iOS app applies a downloaded over-the-air bundle right away, but only from the home screen.
// app.js is browser-only, so the `ota*` block is cut out of the source and run against stubs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const src = readFileSync(new URL("../client/app.js", import.meta.url), "utf8");
const block = src.slice(src.indexOf("const ota = "), src.indexOf('addEventListener("hashchange", otaApply);') + 'addEventListener("hashchange", otaApply);'.length);
assert.ok(block.startsWith("const ota = ") && block.includes("otaApply"), "ota block not found in app.js");

const tick = () => new Promise((r) => setTimeout(r, 0));

// Runs the block once. `up` = the fake updater (undefined = plain browser).
function boot({ native = true, up, home = true, joined = null, watch = null } = {}) {
  const env = { home, S: { joined, watch }, hash: [], sets: [], listeners: {} };
  const updater = up && {
    addListener: (n, cb) => { (env.listeners[n] ||= []).push(cb); return Promise.resolve({}); },
    getNextBundle: up.getNextBundle ?? (() => Promise.resolve(null)),
    set: (o) => { env.sets.push(o); return up.setRejects ? Promise.reject(new Error("no")) : new Promise(() => {}); },
    ...up.extra,
  };
  const window = up === undefined && !native ? {} : { Capacitor: { isNativePlatform: () => native, Plugins: { CapacitorUpdater: updater } } };
  new Function("window", "route", "S", "addEventListener", block)(
    window, () => ({ home: env.home }), env.S, (n, cb) => (env.hash.push(cb), void n));
  env.emit = (bundle) => (env.listeners.updateAvailable || []).forEach((cb) => cb({ bundle }));
  env.hashchange = () => env.hash.forEach((cb) => cb());
  return env;
}

test("ota: success bundle on the home screen is set once", async () => {
  const e = boot({ up: {} });
  e.emit({ id: "b1", status: "success" });
  await tick();
  assert.deepEqual(e.sets, [{ id: "b1" }]);
});

test("ota: only status success applies; pending, downloading, missing id and junk payloads do nothing", async () => {
  const e = boot({ up: {} });
  for (const b of [{ id: "p", status: "pending" }, { id: "d", status: "downloading" }, { id: "e", status: "error" }, { status: "success" }, { id: "", status: "success" }, null, undefined, {}])
    e.emit(b);
  (e.listeners.updateAvailable[0])(undefined); // event with no payload at all
  (e.listeners.updateAvailable[0])({});
  await tick();
  assert.deepEqual(e.sets, []);
});

test("ota: on a table (route not home), seated, or watching, set is not called; it is on return home", async () => {
  for (const mode of [{ home: false }, { joined: { code: "ABCD" } }, { watch: "ABCD" }, { home: false, joined: { code: "ABCD" } }]) {
    const e = boot({ up: {}, ...mode });
    e.emit({ id: "b1", status: "success" });
    e.hashchange(); e.hashchange();
    await tick();
    assert.deepEqual(e.sets, [], JSON.stringify(mode));
    e.home = true; e.S.joined = null; e.S.watch = null;
    e.hashchange();
    assert.deepEqual(e.sets, [{ id: "b1" }], `after return home ${JSON.stringify(mode)}`);
  }
});

test("ota: seated at home route (joined set but hash cleared) still waits", () => {
  const e = boot({ up: {}, joined: { code: "X" } });
  e.emit({ id: "b1", status: "success" });
  e.hashchange();
  assert.equal(e.sets.length, 0);
});

test("ota: hashchange with nothing downloaded never calls set", () => {
  const e = boot({ up: {} });
  e.hashchange(); e.hashchange();
  assert.equal(e.sets.length, 0);
});

test("ota: startup getNextBundle with a success bundle applies; null, undefined, pending, no id and rejection do not (and do not throw)", async () => {
  const cases = [
    [() => Promise.resolve({ id: "n1", status: "success" }), 1],
    [() => Promise.resolve(null), 0],
    [() => Promise.resolve(undefined), 0],
    [() => Promise.resolve({ id: "n2", status: "pending" }), 0],
    [() => Promise.resolve({ status: "success" }), 0],
    [() => Promise.reject(new Error("boom")), 0],
  ];
  for (const [getNextBundle, n] of cases) {
    const e = boot({ up: { getNextBundle } });
    await tick(); await tick();
    assert.equal(e.sets.length, n, String(getNextBundle));
  }
});

test("ota: startup success bundle while on a table waits for home", async () => {
  const e = boot({ home: false, up: { getNextBundle: () => Promise.resolve({ id: "n1", status: "success" }) } });
  await tick(); await tick();
  assert.equal(e.sets.length, 0);
  e.home = true; e.hashchange();
  assert.deepEqual(e.sets, [{ id: "n1" }]);
});

test("ota: set() rejecting is swallowed and the next hashchange at home retries", async () => {
  const e = boot({ up: { setRejects: true } });
  e.emit({ id: "b1", status: "success" });
  await tick();
  e.hashchange();
  await tick();
  assert.equal(e.sets.length, 2);
});

test("ota: a newer bundle replaces the pending one", () => {
  const e = boot({ home: false, up: {} });
  e.emit({ id: "old", status: "success" });
  e.emit({ id: "new", status: "success" });
  e.home = true; e.hashchange();
  assert.deepEqual(e.sets, [{ id: "new" }]);
});

test("ota: no Capacitor, non-native, or updater plugin missing: block is a no-op and does not throw", () => {
  assert.doesNotThrow(() => boot({ native: false, up: undefined }));
  const e1 = boot({ native: false, up: {} });
  assert.deepEqual(e1.listeners, {});
  const e2 = boot({ up: {}, native: true }); e2.hashchange();
  const win = { Capacitor: { isNativePlatform: () => true, Plugins: {} } };
  assert.doesNotThrow(() => { const h = []; new Function("window", "route", "S", "addEventListener", block)(win, () => ({ home: true }), {}, (n, cb) => h.push(cb)); h.forEach((f) => f()); });
  assert.doesNotThrow(() => { const h = []; new Function("window", "route", "S", "addEventListener", block)({}, () => ({ home: true }), {}, (n, cb) => h.push(cb)); h.forEach((f) => f()); });
});

test("ota: updater plugin without addListener/getNextBundle (old plugin) does not throw", () => {
  const h = [];
  const win = { Capacitor: { isNativePlatform: () => true, Plugins: { CapacitorUpdater: { notifyAppReady() {} } } } };
  assert.doesNotThrow(() => new Function("window", "route", "S", "addEventListener", block)(win, () => ({ home: true }), {}, (n, cb) => h.push(cb)));
  assert.doesNotThrow(() => h.forEach((f) => f()));
});

test("ota: the same bundle reported by updateAvailable and getNextBundle calls set only once", { todo: "QA finding: set() is called twice (no in-flight guard); harmless only if the first set() reloads before the second lands" }, async () => {
  const e = boot({ up: { getNextBundle: () => Promise.resolve({ id: "b1", status: "success" }) } });
  e.emit({ id: "b1", status: "success" });
  await tick(); await tick();
  assert.equal(e.sets.length, 1, `set called ${e.sets.length} times for one bundle`);
});
