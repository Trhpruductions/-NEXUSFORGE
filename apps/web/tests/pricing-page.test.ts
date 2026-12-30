import test from "node:test";
import assert from "node:assert/strict";
import { paymentsNotice, tablePrice } from "../src/lib/pricing-page";

test("one payments notice at a time: checking, unreachable, closed, test mode, none", () => {
  assert.equal(paymentsNotice(true, null), "checking");
  assert.equal(paymentsNotice(false, null), "unreachable");
  assert.equal(paymentsNotice(false, { ready: false, testMode: true }), "closed");
  assert.equal(paymentsNotice(false, { ready: true, testMode: true }), "test");
  assert.equal(paymentsNotice(false, { ready: true, testMode: false }), null);
});

test("comparison table prices follow the billing interval", () => {
  assert.equal(tablePrice("NONE", "YEARLY"), "$0");
  assert.equal(tablePrice("CORE", "MONTHLY"), "$3.99/mo");
  assert.equal(tablePrice("INFINITE", "YEARLY"), "$399/yr");
});
