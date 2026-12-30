import test from "node:test";
import assert from "node:assert/strict";
import { nextTabIndex } from "../src/lib/a11y/tab-keys";

test("tab arrows wrap, Home and End jump, other keys are left alone", () => {
  assert.equal(nextTabIndex(0, "ArrowRight", 4), 1);
  assert.equal(nextTabIndex(3, "ArrowRight", 4), 0);
  assert.equal(nextTabIndex(0, "ArrowLeft", 4), 3);
  assert.equal(nextTabIndex(2, "Home", 4), 0);
  assert.equal(nextTabIndex(1, "End", 4), 3);
  assert.equal(nextTabIndex(1, "ArrowDown", 4), null);
  assert.equal(nextTabIndex(1, "Tab", 4), null);
  assert.equal(nextTabIndex(0, "ArrowRight", 0), null);
});
