/**
 * The webhook receiver shown on the Developers page. It matches the signing in apps/server/src/lib/webhooks.ts;
 * tests/webhook-signature-example.test.ts runs the function below against a signature made the same way.
 */
export const WEBHOOK_VERIFY_FUNCTION = [
  'function verifySignature(header, rawBody, secret, nowSeconds = Math.floor(Date.now() / 1000)) {',
  '  const match = /^t=(\\d+),v1=([0-9a-f]{64})$/.exec(header ?? "");',
  '  if (!match) return false;',
  '  const [, t, v1] = match;',
  '  if (Math.abs(nowSeconds - Number(t)) > 300) return false;',
  '',
  '  // The HMAC key is the SHA-256 (hex) of your webhook secret.',
  '  const key = createHash("sha256").update(secret).digest("hex");',
  '  const expected = createHmac("sha256", key).update(`${t}.`).update(rawBody).digest("hex");',
  '  const a = Buffer.from(expected);',
  '  const b = Buffer.from(v1);',
  '  return a.length === b.length && timingSafeEqual(a, b);',
  '}',
].join("\n");

export const WEBHOOK_VERIFY_EXAMPLE = [
  'import { createHash, createHmac, timingSafeEqual } from "node:crypto";',
  'import express from "express";',
  '',
  '// Shown once, when you create the webhook. Keep it on your server.',
  'const SECRET = process.env.NEXUSFORGE_WEBHOOK_SECRET;',
  '',
  WEBHOOK_VERIFY_FUNCTION,
  '',
  'const app = express();',
  '',
  '// express.raw keeps the exact bytes that were signed. Do not re-serialise the JSON.',
  'app.post("/webhooks/nexusforge", express.raw({ type: "application/json" }), (req, res) => {',
  '  const header = req.get("X-NexusForge-Signature");',
  '  if (!Buffer.isBuffer(req.body) || !verifySignature(header, req.body, SECRET)) {',
  '    return res.sendStatus(401);',
  '  }',
  '  const data = JSON.parse(req.body.toString("utf8"));',
  '  console.log(data.event, data.payload ?? data.message);',
  '  res.sendStatus(204);',
  '});',
  '',
  'app.listen(8080);',
].join("\n");
