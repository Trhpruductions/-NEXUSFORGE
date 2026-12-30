import test from "node:test";
import assert from "node:assert/strict";
import { ACTIVITY_METADATA_MAX_BYTES, ACTIVITY_METADATA_MAX_DEPTH, activityMetadataProblem, outsideLinks } from "../src/lib/activity-metadata.js";
import { env } from "../src/config/env.js";

// Activity details were stored as any JSON the client sent (up to the 10 MB request limit, nested as deep as it
// liked) and sent out again with the profile.

test("ordinary activity details are accepted", () => {
  assert.equal(activityMetadataProblem(undefined), null);
  assert.equal(activityMetadataProblem(null), null);
  assert.equal(activityMetadataProblem({ game: "Rocket League", party: { size: 2, max: 3 }, startedAt: 1730000000 }), null);
  assert.equal(activityMetadataProblem({ assets: { large: { image: "art.png", text: "Map" } }, tags: ["ranked", "eu"] }), null);
});

test("activity details over the size limit are refused", () => {
  assert.equal(activityMetadataProblem({ note: "x".repeat(ACTIVITY_METADATA_MAX_BYTES - 20) }), null);
  assert.match(activityMetadataProblem({ note: "x".repeat(ACTIVITY_METADATA_MAX_BYTES) }) ?? "", /KB/);
  // Bytes, not characters: multi-byte text counts for what it weighs.
  assert.match(activityMetadataProblem({ note: "😀".repeat(ACTIVITY_METADATA_MAX_BYTES / 3) }) ?? "", /KB/);
  assert.match(activityMetadataProblem(Array.from({ length: 2000 }, (_, i) => i)) ?? "", /KB/);
});

test("deeply nested activity details are refused", () => {
  let atLimit: unknown = "leaf";
  for (let i = 0; i < ACTIVITY_METADATA_MAX_DEPTH; i++) atLimit = { a: atLimit };
  assert.equal(activityMetadataProblem(atLimit), null);
  assert.match(activityMetadataProblem({ a: atLimit }) ?? "", /nested/);
  assert.match(activityMetadataProblem([[[[["too deep"]]]]]) ?? "", /nested/);
  // A very deep value is turned down without walking all of it.
  let deep: unknown = 1;
  for (let i = 0; i < 100_000; i++) deep = [deep];
  assert.match(activityMetadataProblem(deep) ?? "", /nested/);
});

test("activity details may only link to our own uploads", () => {
  const own = `${(env.API_PUBLIC_URL ?? `http://127.0.0.1:${env.PORT}`).replace(/\/$/, "")}/uploads/u1/art.png`;
  assert.equal(activityMetadataProblem({ assets: { large: { image: own } } }), null);
  for (const link of ["https://tracker.example/pixel.png", "http://10.0.0.1/a.png", "//evil.example/a.png", "data:image/png;base64,AAAA", "javascript:alert(1)", " HTTPS://x.example/a"]) {
    assert.match(activityMetadataProblem({ assets: { large: { image: link } } }) ?? "", /uploaded to Nexus Forge/, link);
  }
  // Ordinary text with a colon isn't a link.
  assert.deepEqual(outsideLinks({ party: "Party: 2/4", note: "Ranked: gold", time: "12:30" }), []);
  assert.deepEqual(outsideLinks(["https://a.example/x", { deep: ["https://b.example/y"] }]), ["https://a.example/x", "https://b.example/y"]);
});

test("links dressed up to slip past a simple check are still caught", () => {
  for (const link of ["\u0001https://evil.example/x.png", "ht\ttps://evil.example/x.png", "https://evil\n.example/x.png", "\\\\evil.example/x.png", "  //evil.example/x.png", "JaVaScRiPt:alert(1)", "wss://evil.example/socket"]) {
    assert.equal(outsideLinks({ image: link }).length, 1, JSON.stringify(link));
  }
  // Text and relative paths are fine.
  assert.deepEqual(outsideLinks({ a: "art.png", b: "Mode: duo", c: "https: is a word here", d: "/uploads/u1/a.png" }), []);
});
