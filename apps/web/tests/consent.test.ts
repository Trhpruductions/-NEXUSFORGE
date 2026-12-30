import test from "node:test";
import assert from "node:assert/strict";
import { analyticsAllowed, CONSENT_KEY, gpcEnabled, parseConsent, readConsent, subscribeConsent, writeConsent } from "../src/lib/consent";

function fakeStorage() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}
const now = Date.parse("2026-12-29T12:00:00.000Z");

test("saves the choice under one key, reads it back and tells subscribers", () => {
  const storage = fakeStorage();
  let calls = 0;
  const stop = subscribeConsent(() => calls++);
  assert.equal(readConsent(storage, now), null);
  writeConsent({ analytics: true }, storage, now);
  assert.deepEqual(JSON.parse(storage.getItem(CONSENT_KEY)!), { version: 1, analytics: true, decidedAt: "2026-12-29T12:00:00.000Z" });
  assert.equal(analyticsAllowed(readConsent(storage, now)), true);
  writeConsent({ analytics: false }, storage, now);
  assert.equal(analyticsAllowed(readConsent(storage, now)), false);
  stop();
  writeConsent({ analytics: true }, storage, now);
  assert.equal(calls, 2);
});

test("invalid JSON, wrong shapes, old versions and choices over 12 months old are not decisions", () => {
  const good = { version: 1, analytics: true, decidedAt: "2026-12-01T00:00:00.000Z" };
  assert.ok(parseConsent(JSON.stringify(good), now));
  const changed = [{ version: 0 }, { analytics: "yes" }, { decidedAt: "soon" }, { decidedAt: "2025-12-01T00:00:00.000Z" }];
  for (const bad of ["{oops", "null", "true", "", ...changed.map((change) => JSON.stringify({ ...good, ...change }))]) {
    assert.equal(parseConsent(bad, now), null, bad);
  }
});

test("Global Privacy Control keeps analytics off until the visitor chooses", () => {
  assert.equal(gpcEnabled({ globalPrivacyControl: true }), true);
  assert.equal(gpcEnabled({}), false);
  assert.equal(gpcEnabled(undefined), false);
  assert.equal(analyticsAllowed(readConsent(fakeStorage(), now)), false);
});

test("a browser that refuses to save still remembers the choice for this page", () => {
  const storage = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  writeConsent({ analytics: false }, storage, now);
  assert.equal(readConsent(storage, now)?.analytics, false);
});
