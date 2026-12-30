import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { WEBHOOK_VERIFY_EXAMPLE, WEBHOOK_VERIFY_FUNCTION } from "../src/lib/webhook-verify-example";

type Verify = (header: string | undefined, rawBody: Buffer, secret: string, nowSeconds?: number) => boolean;

// Runs the very code the page shows.
const verify = new Function("createHash", "createHmac", "timingSafeEqual", `${WEBHOOK_VERIFY_FUNCTION}\nreturn verifySignature;`)(
  createHash,
  createHmac,
  timingSafeEqual,
) as Verify;

const secret = "example-webhook-secret";
const body = JSON.stringify({ event: "bot.command.executed", timestamp: "2026-01-01T00:00:00.000Z", payload: { commandName: "rules" } });
const now = 1_800_000_000;

// The server's signing (apps/server/src/lib/webhooks.ts): it keeps only sha256(secret) and uses that as the key.
function sign(rawBody: string, t: number) {
  const secretHash = createHash("sha256").update(secret).digest("hex");
  return `t=${t},v1=${createHmac("sha256", secretHash).update(`${t}.${rawBody}`).digest("hex")}`;
}

test("the example accepts a delivery signed the way the server signs it", () => {
  assert.equal(verify(sign(body, now), Buffer.from(body), secret, now), true);
  assert.equal(verify(sign(body, now - 300), Buffer.from(body), secret, now), true);
});

test("the example rejects a changed body, a wrong secret, an old or future time and a bad header", () => {
  const header = sign(body, now);
  assert.equal(verify(header, Buffer.from(body.replace("rules", "other")), secret, now), false);
  assert.equal(verify(header, Buffer.from(body), "another-secret", now), false);
  assert.equal(verify(sign(body, now - 301), Buffer.from(body), secret, now), false);
  assert.equal(verify(sign(body, now + 301), Buffer.from(body), secret, now), false);
  assert.equal(verify(undefined, Buffer.from(body), secret, now), false);
  assert.equal(verify(`t=${now},v1=abc`, Buffer.from(body), secret, now), false);
});

test("the full example reads the signature header from the raw body", () => {
  assert.ok(WEBHOOK_VERIFY_EXAMPLE.includes(WEBHOOK_VERIFY_FUNCTION));
  assert.ok(WEBHOOK_VERIFY_EXAMPLE.includes('req.get("X-NexusForge-Signature")'));
  assert.ok(WEBHOOK_VERIFY_EXAMPLE.includes("express.raw("));
});
