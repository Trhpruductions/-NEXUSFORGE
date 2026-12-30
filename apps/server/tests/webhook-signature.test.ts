import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { signedWebhookHeaders, webhookSignature } from "../src/lib/webhooks.js";

// Developer webhook deliveries used to carry no signature, although the developer page says they are signed, so a
// receiver couldn't tell a real delivery from anyone posting to its URL.

/** What a developer's receiver does with the secret it was shown once (see the comment on webhookSignature). */
function receiverAccepts(secret: string, rawBody: string, header: string, nowSeconds: number, toleranceSeconds = 300) {
  const parts = Object.fromEntries(header.split(",").map((part) => part.split("=") as [string, string]));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || Math.abs(nowSeconds - t) > toleranceSeconds) return false;
  const key = createHash("sha256").update(secret).digest("hex");
  const expected = Buffer.from(createHmac("sha256", key).update(`${t}.${rawBody}`).digest("hex"));
  const given = Buffer.from(parts.v1 ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const secret = randomBytes(24).toString("hex");
const secretHash = createHash("sha256").update(secret).digest("hex");
const body = JSON.stringify({ event: "bot.created", timestamp: "2026-11-01T00:00:00.000Z", payload: { botId: "b1" } });

test("the signature header is t=<unix seconds>,v1=<64 hex characters>", () => {
  assert.match(webhookSignature(secretHash, body, 1_790_000_000), /^t=1790000000,v1=[0-9a-f]{64}$/);
});

test("a receiver holding the secret shown at creation can verify a delivery", () => {
  const header = webhookSignature(secretHash, body, 1_790_000_000);
  assert.equal(receiverAccepts(secret, body, header, 1_790_000_030), true);
});

test("a changed body, another webhook's secret or an old timestamp fail verification", () => {
  const header = webhookSignature(secretHash, body, 1_790_000_000);
  assert.equal(receiverAccepts(secret, body.replace("b1", "b2"), header, 1_790_000_000), false);
  assert.equal(receiverAccepts(randomBytes(24).toString("hex"), body, header, 1_790_000_000), false);
  assert.equal(receiverAccepts(secret, body, header, 1_790_000_000 + 3600), false, "replayed an hour later");
  // Moving the timestamp forward breaks the signature, so a replay can't be refreshed.
  assert.equal(receiverAccepts(secret, body, header.replace("t=1790000000", "t=1790003600"), 1_790_003_600), false);
});

test("signed delivery headers carry the event, the subscription and a signature over the same moment", () => {
  const at = new Date("2026-11-01T12:00:00.000Z");
  const headers = signedWebhookHeaders("bot.created", { id: "sub_1", secretHash }, body, at);
  const sent = new Headers(headers); // throws on an invalid header name
  assert.equal(sent.get("x-nexusforge-webhook-event"), "bot.created");
  assert.equal(sent.get("x-nexusforge-webhook-subscription-id"), "sub_1");
  assert.equal(sent.get("x-nexusforge-webhook-delivered-at"), at.toISOString());
  const signature = sent.get("x-nexusforge-signature") ?? "";
  assert.match(signature, new RegExp(`^t=${at.getTime() / 1000},v1=[0-9a-f]{64}$`));
  assert.equal(receiverAccepts(secret, body, signature, at.getTime() / 1000), true);
});
