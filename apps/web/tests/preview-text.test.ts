import test from "node:test";
import assert from "node:assert/strict";
import { previewText } from "../src/lib/plain-text";

test("bio previews drop markdown marks but keep the words", () => {
  assert.equal(previewText("**Hank | TRH** — CEO\n# Builder\n> quote\n- item ~~old~~ `code` ||secret||"), "Hank | TRH — CEO Builder quote item old code secret");
  assert.equal(previewText("snake_case_name and *star*"), "snake_case_name and *star*");
  assert.equal(previewText("gg &lt;3"), "gg <3");
  assert.equal(previewText(null), "");
});
