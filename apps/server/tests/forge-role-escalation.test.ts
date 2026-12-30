import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { signAccessToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { forgeManagementRouter } from "../src/routes/forge-management.routes.js";
import { globalErrorHandler } from "../src/middleware/error-handler.js";
import { assertNotLiveDatabase } from "./helpers/live-database-guard.js";

// Anyone with "Manage roles" could give themselves (or a friend) a lower role that carries powers they don't have,
// such as banning, because only the role's position was checked. Assigning a role now needs every permission it grants.
// Writes three users, a forge and its roles (removed afterwards), so never against the live database.
assertNotLiveDatabase();

const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const owner = { id: randomUUID(), username: `rol_o_${RUN}`.slice(0, 32) };
const mod = { id: randomUUID(), username: `rol_m_${RUN}`.slice(0, 32) };
const member = { id: randomUUID(), username: `rol_x_${RUN}`.slice(0, 32) };
const forgeId = randomUUID();
const roles = { mods: randomUUID(), banners: randomUUID(), helpers: randomUUID(), secret: randomUUID() };

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/forges", forgeManagementRouter);
app.use(globalErrorHandler);
const server = app.listen(0, "127.0.0.1");
const tokens: Record<string, string> = {};

before(async () => {
  await once(server, "listening");
  for (const user of [owner, mod, member]) {
    await prisma.user.create({ data: { id: user.id, username: user.username, email: `${user.username}@example.test`, password: "not-a-login", birthdate: new Date("1990-01-01") } });
    tokens[user.id] = signAccessToken({ sub: user.id, username: user.username, email: `${user.username}@example.test`, jti: randomUUID() });
  }
  await prisma.forge.create({ data: { id: forgeId, name: "Role test forge", ownerId: owner.id, inviteCode: `r${RUN}`.slice(0, 16) } });
  await prisma.role.createMany({
    data: [
      { id: roles.mods, forgeId, name: "Mods", color: "#ffffff", position: 5, permissions: { manageRoles: true } },
      { id: roles.banners, forgeId, name: "Banners", color: "#ffffff", position: 2, permissions: { banUsers: true } },
      { id: roles.helpers, forgeId, name: "Helpers", color: "#ffffff", position: 1, permissions: {} },
      // No permissions, but it is the key to a private channel the moderator can't see.
      { id: roles.secret, forgeId, name: "Secret", color: "#ffffff", position: 1, permissions: {} },
    ],
  });
  await prisma.channel.create({ data: { forgeId, name: "owners-only", isPrivate: true, allowedRoleIds: [roles.secret] } });
  for (const user of [owner, mod, member]) await prisma.forgeMember.create({ data: { userId: user.id, forgeId } });
  const modMember = await prisma.forgeMember.findUniqueOrThrow({ where: { userId_forgeId: { userId: mod.id, forgeId } } });
  await prisma.memberRole.create({ data: { forgeMemberId: modMember.id, roleId: roles.mods } });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.forge.deleteMany({ where: { id: forgeId } });
  await prisma.user.deleteMany({ where: { id: { in: [owner.id, mod.id, member.id] } } });
  await prisma.$disconnect();
});

async function setRoles(as: { id: string }, target: { id: string }, roleIds: string[]) {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/api/forges/${forgeId}/members/${target.id}/roles`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokens[as.id]}`, Cookie: "nf_csrf=t", "x-csrf-token": "t" },
    body: JSON.stringify({ roleIds }),
  });
  return { status: response.status, json: (await response.json().catch(() => null)) as Record<string, unknown> | null };
}

async function rolesOf(user: { id: string }) {
  const links = await prisma.memberRole.findMany({ where: { forgeMember: { userId: user.id, forgeId } }, select: { roleId: true } });
  return links.map((link) => link.roleId).sort();
}

test("a role manager can't give themselves a lower role that can ban", async () => {
  const result = await setRoles(mod, mod, [roles.mods, roles.banners]);
  assert.equal(result.status, 403);
  assert.match(String(result.json?.error), /banUsers/);
  assert.deepEqual(await rolesOf(mod), [roles.mods]);
});

test("a role manager can't hand that role to someone else either", async () => {
  const result = await setRoles(mod, member, [roles.banners]);
  assert.equal(result.status, 403);
  assert.deepEqual(await rolesOf(member), []);
});

test("a role manager can still assign a role whose permissions they hold", async () => {
  const result = await setRoles(mod, member, [roles.helpers]);
  assert.equal(result.status, 200, JSON.stringify(result.json));
  assert.deepEqual(await rolesOf(member), [roles.helpers]);
});

test("the owner can assign any role below their own", async () => {
  const result = await setRoles(owner, member, [roles.helpers, roles.banners]);
  assert.equal(result.status, 200, JSON.stringify(result.json));
  assert.deepEqual(await rolesOf(member), [roles.banners, roles.helpers].sort());
});

test("a role someone already has is kept when a role manager edits their other roles", async () => {
  // The member keeps Banners (given by the owner) while the moderator removes Helpers.
  const result = await setRoles(mod, member, [roles.banners]);
  assert.equal(result.status, 200, JSON.stringify(result.json));
  assert.deepEqual(await rolesOf(member), [roles.banners]);
});

test("a role manager can't give out a role that opens a private channel they can't see", async () => {
  const self = await setRoles(mod, mod, [roles.mods, roles.secret]);
  assert.equal(self.status, 403);
  assert.match(String(self.json?.error), /#owners-only/);
  assert.deepEqual(await rolesOf(mod), [roles.mods]);
  // The owner sees every channel, so they can.
  const byOwner = await setRoles(owner, member, [roles.banners, roles.secret]);
  assert.equal(byOwner.status, 200, JSON.stringify(byOwner.json));
});
