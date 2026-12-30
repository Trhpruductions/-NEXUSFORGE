import { createHmac } from "node:crypto";
import { prisma } from "./prisma.js";
import { safePostJson } from "./link-preview.js";

/** Delivery headers. Header names must be plain tokens (no spaces), or the request is never sent. */
export function webhookHeaders(event: string, subscriptionId: string, deliveredAt = new Date().toISOString()): Record<string, string> {
  return {
    "X-NexusForge-Webhook-Event": event,
    "X-NexusForge-Webhook-Subscription-Id": subscriptionId,
    "X-NexusForge-Webhook-Delivered-At": deliveredAt,
  };
}

/**
 * The X-NexusForge-Signature header value: "t=<unix seconds>,v1=<hex HMAC-SHA256 of `${t}.${raw body}`>".
 *
 * The key is the SHA-256 (hex) of the webhook secret shown once at creation: the server only keeps that hash
 * (secretHash), never the secret. To verify a delivery, a receiver computes key = sha256_hex(secret), then
 * HMAC-SHA256(key, `${t}.${raw request body}`) as hex, compares it with v1 in constant time, and rejects a t
 * more than 5 minutes from its own clock, so a captured delivery can't be replayed later.
 */
export function webhookSignature(secretHash: string, body: string, timestampSeconds = Math.floor(Date.now() / 1000)): string {
  const v1 = createHmac("sha256", secretHash).update(`${timestampSeconds}.${body}`).digest("hex");
  return `t=${timestampSeconds},v1=${v1}`;
}

/** Delivery headers plus the signature, both stamped with the same moment. Sign the exact bytes that are sent. */
export function signedWebhookHeaders(event: string, subscription: { id: string; secretHash: string }, body: string, now = new Date()): Record<string, string> {
  return {
    ...webhookHeaders(event, subscription.id, now.toISOString()),
    "X-NexusForge-Signature": webhookSignature(subscription.secretHash, body, Math.floor(now.getTime() / 1000)),
  };
}

const WEBHOOK_TIMEOUT_MS = 10_000;

export type WebhookEventPayload = Record<string, unknown>;

export async function dispatchDeveloperWebhookEvent(
  userId: string,
  eventName: string,
  payload: WebhookEventPayload,
) {
  const subscriptions = await prisma.webhookSubscription.findMany({
    where: {
      userId,
      enabled: true,
      OR: [{ events: { equals: [] } }, { events: { has: eventName } }],
    },
    select: {
      id: true,
      url: true,
      secretHash: true,
    },
  });

  const body = JSON.stringify({
    event: eventName,
    timestamp: new Date().toISOString(),
    payload,
  });

  // Sent through safePostJson: a developer picks the URL, so it must never reach this
  // machine or the local network (no private addresses, no redirects).
  const sendPromises = subscriptions.map(async (subscription) => {
    const response = await safePostJson(
      subscription.url,
      body,
      signedWebhookHeaders(eventName, subscription, body),
      WEBHOOK_TIMEOUT_MS,
    );
    if (!response) {
      console.error(`[webhooks] Delivery ${eventName} to subscription ${subscription.id} failed: unreachable or not allowed`);
    } else if (response.status < 200 || response.status >= 300) {
      console.error(`[webhooks] Delivery ${eventName} to subscription ${subscription.id} failed: HTTP ${response.status}`);
    }
  });

  await Promise.allSettled(sendPromises);
}
