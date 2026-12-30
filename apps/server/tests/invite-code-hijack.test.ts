import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { signAccessToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { forgesRouter } from "../src/routes/forges.routes.js";
import { globalErrorHandler } from "../src/middleware/error-handler.js";
import { assertNotLiveDatabase } from "./helpers/live-database-guard.js";

// Custom invite codes and invite links share one namespace, and a custom code wins when both match. Anyone could
// claim another forge's shared invite link as their custom code and send its visitors to a lookalike forge.
// Writes two users, two forges and one invite (removed afterwards), so never against the live database.
assertNotLiveDatabase();

const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const victim = { id: randomUUID(), username: `inv_v_${RUN}`.slice(0, 32) };
const attacker = { id: randomUUID(), username: `inv_a_${RUN}`.slice(0, 32) };
const victimForgeId = randomUUID();
const attackerForgeId = randomUUID();
const sharedLink = `link${RUN}`.slice(0, 16);

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/forges", forgesRouter);
app.use(globalErrorHandler);
const server = app.listen(0, "127.0.0.1");
const tokens: Record<string, string> = {};

before(async () => {
  await once(server, "listening");
  for (const user of [victim, attacker]) {
    await prisma.user.create({ data: { id: user.id, username: user.username, email: `${user.username}@example.test`, password: "not-a-login", birthdate: new Date("1990-01-01") } });
    tokens[user.id] = signAccessToken({ sub: user.id, username: user.username, email: `${user.username}@example.test`, jti: randomUUID() });
  }
  await prisma.forge.create({ data: { id: victimForgeId, name: "Victim forge", ownerId: victim.id, inviteCode: `v${RUN}`.slice(0, 16) } });
  await prisma.forge.create({ data: { id: attackerForgeId, name: "Lookalike", ownerId: attacker.id, inviteCode: `a${RUN}`.slice(0, 16) } });
  await prisma.forgeInvite.create({ data: { code: sharedLink, forgeId: victimForgeId, creatorId: victim.id } });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.forge.deleteMany({ where: { ownerId: { in: [victim.id, attacker.id] } } });
  await prisma.user.deleteMany({ where: { id: { in: [victim.id, attacker.id] } } });
  await prisma.$disconnect();
});

async function call(method: string, path: string, as: { id: string } | null, body?: unknown) {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/api/forges${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(as ? { Authorization: `Bearer ${tokens[as.id]}`, Cookie: "nf_csrf=t", "x-csrf-token": "t" } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, json: (await response.json().catch(() => null)) as Record<string, unknown> | null };
}

test("another forge's invite link is reported as taken", async () => {
  const check = await call("GET", `/availability/${sharedLink}`, null);
  assert.equal(check.status, 200);
  assert.equal(check.json?.available, false);
  assert.equal(check.json?.reason, "taken");
  // The forge that owns the link may still turn it into its custom code.
  const own = await call("GET", `/availability/${sharedLink}?currentForgeId=${victimForgeId}`, null);
  assert.equal(own.json?.available, true);
});

test("a new forge can't take another forge's invite link as its custom code", async () => {
  const created = await call("POST", "/", attacker, { name: "Lookalike two", inviteCode: sharedLink });
  assert.equal(created.status, 409);
  assert.equal(await prisma.forge.count({ where: { inviteCode: sharedLink } }), 0);
});

test("an existing forge can't switch its custom code to another forge's invite link", async () => {
  const changed = await call("PATCH", `/${attackerForgeId}/invite`, attacker, { inviteCode: sharedLink });
  assert.equal(changed.status, 409);
  const forge = await prisma.forge.findUnique({ where: { id: attackerForgeId }, select: { inviteCode: true } });
  assert.notEqual(forge?.inviteCode, sharedLink);
});

test("the public invite page shows a visitor only what they need", async () => {
  const opened = await call("GET", `/public/${sharedLink}`, null);
  assert.equal(opened.status, 200);
  const forge = opened.json?.forge as Record<string, unknown>;
  assert.equal(forge.name, "Victim forge");
  assert.equal(typeof forge.memberCount, "number");
  // A limited link must not reveal the server's permanent code, which works without limits.
  assert.equal(forge.inviteCode, sharedLink);
  assert.ok(!JSON.stringify(opened.json).includes(`v${RUN}`.slice(0, 16)));
  // View and join counts are for the server's members, not anyone holding a link.
  for (const key of ["inviteViewCount", "inviteJoinCount", "inviteLastViewedAt", "inviteLastJoinedAt", "_count"]) {
    assert.equal(key in forge, false, `${key} should not be public`);
  }
});

test("a revoked or expired link stays reserved for its forge", async () => {
  await prisma.forgeInvite.update({ where: { code: sharedLink }, data: { revokedAt: new Date() } });
  const changed = await call("PATCH", `/${attackerForgeId}/invite`, attacker, { inviteCode: sharedLink });
  assert.equal(changed.status, 409);
});

test("a revoked link tells visitors it has run out", async () => {
  const opened = await call("GET", `/public/${sharedLink}`, null);
  assert.equal(opened.status, 410);
  assert.equal(opened.json?.forge, undefined);
});
