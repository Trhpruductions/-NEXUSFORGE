import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "socket.io";
import { sha256, signAccessToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { resetIoForTests, setIo } from "../src/lib/realtime.js";
import { isSessionActive } from "../src/lib/sessions.js";
import { authRouter } from "../src/routes/auth.routes.js";
import { settingsRouter } from "../src/routes/settings.routes.js";
import { ageVerificationRouter } from "../src/routes/age-verification.routes.js";
import { globalErrorHandler } from "../src/middleware/error-handler.js";
import { assertNotLiveDatabase } from "./helpers/live-database-guard.js";

// Signing out (or ending a device from Settings) revoked the sign-in but left that device's live connection open,
// and it could reconnect for up to 15 minutes. A date of birth on file could also be changed to an under-18 one with
// only a session, which locked the owner out and deleted the account.
// Writes three users and their sessions (removed afterwards), so never against the live database.
assertNotLiveDatabase();

const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const alice = { id: randomUUID(), username: `ses_a_${RUN}`.slice(0, 32) };
const adult = { id: randomUUID(), username: `age_a_${RUN}`.slice(0, 32) };
const noDate = { id: randomUUID(), username: `age_n_${RUN}`.slice(0, 32) };

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", authRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/age-verification", ageVerificationRouter);
app.use(globalErrorHandler);
const server = app.listen(0, "127.0.0.1");

type FakeSocket = { data: { jti?: string; sid?: string }; events: string[]; closed: boolean; emit: (event: string) => void; disconnect: () => void };
function fakeSocket(sid?: string): FakeSocket {
  const socket: FakeSocket = {
    data: { jti: randomUUID(), sid },
    events: [],
    closed: false,
    emit(event) {
      socket.events.push(event);
    },
    disconnect() {
      socket.closed = true;
    },
  };
  return socket;
}
function useSockets(sockets: FakeSocket[]) {
  setIo({ in: () => ({ fetchSockets: async () => sockets }) } as unknown as Server);
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const DAY = 24 * 60 * 60_000;
async function addSession(userId: string, sessionId: string, options: { revoked?: boolean; expired?: boolean } = {}) {
  const raw = randomUUID();
  const row = await prisma.refreshToken.create({
    data: {
      userId,
      sessionId,
      tokenHash: sha256(raw),
      expiresAt: new Date(Date.now() + (options.expired ? -DAY : DAY)),
      revokedAt: options.revoked ? new Date() : null,
    },
  });
  return { raw, row };
}

function tokenFor(user: { id: string; username: string }, sid?: string) {
  return signAccessToken({ sub: user.id, username: user.username, email: `${user.username}@example.test`, jti: randomUUID(), ...(sid ? { sid } : {}) });
}

async function call(method: string, path: string, options: { token?: string; cookie?: string; body?: unknown } = {}) {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Cookie: ["nf_csrf=t", options.cookie].filter(Boolean).join("; "),
      "x-csrf-token": "t",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  return { status: response.status, json: (await response.json().catch(() => null)) as Record<string, unknown> | null };
}

before(async () => {
  await once(server, "listening");
  await prisma.user.create({ data: { id: alice.id, username: alice.username, email: `${alice.username}@example.test`, password: "not-a-login", birthdate: new Date("1990-01-01") } });
  await prisma.user.create({
    data: { id: adult.id, username: adult.username, email: `${adult.username}@example.test`, password: "not-a-login", birthdate: new Date("1990-01-01"), ageVerified: true, ageVerificationLevel: "ATTESTED" },
  });
  await prisma.user.create({ data: { id: noDate.id, username: noDate.username, email: `${noDate.username}@example.test`, password: "not-a-login" } });
});

after(async () => {
  resetIoForTests();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.user.deleteMany({ where: { id: { in: [alice.id, adult.id, noDate.id] } } });
  await prisma.$disconnect();
});

test("a session counts as active only while one of its sign-ins is unrevoked and unexpired", async () => {
  const live = `live-${RUN}`;
  const revoked = `revoked-${RUN}`;
  const expired = `expired-${RUN}`;
  await addSession(alice.id, live);
  await addSession(alice.id, revoked, { revoked: true });
  await addSession(alice.id, expired, { expired: true });
  assert.equal(await isSessionActive(alice.id, live), true);
  assert.equal(await isSessionActive(alice.id, revoked), false);
  assert.equal(await isSessionActive(alice.id, expired), false);
  // Another account's session id never matches.
  assert.equal(await isSessionActive(adult.id, live), false);
});

test("signing out closes this device's live connection and no other", async () => {
  const here = `here-${RUN}`;
  const elsewhere = `elsewhere-${RUN}`;
  const { raw, row } = await addSession(alice.id, here);
  await addSession(alice.id, elsewhere);
  const mine = fakeSocket(here);
  const other = fakeSocket(elsewhere);
  useSockets([mine, other]);

  const result = await call("POST", "/api/auth/logout", { cookie: `nf_refresh=${raw}` });
  assert.equal(result.status, 204);
  await wait(300);

  assert.deepEqual(mine.events, ["session:revoked"]);
  assert.equal(mine.closed, true);
  assert.deepEqual(other.events, []);
  assert.equal(other.closed, false);
  assert.ok((await prisma.refreshToken.findUniqueOrThrow({ where: { id: row.id } })).revokedAt);
  assert.equal(await isSessionActive(alice.id, elsewhere), true);
});

test("ending a device from Settings revokes its whole sign-in and closes its connection", async () => {
  const phone = `phone-${RUN}`;
  const laptop = `laptop-${RUN}`;
  const older = await addSession(alice.id, phone);
  const latest = await addSession(alice.id, phone);
  await addSession(alice.id, laptop);
  const phoneSocket = fakeSocket(phone);
  const laptopSocket = fakeSocket(laptop);
  useSockets([phoneSocket, laptopSocket]);

  const result = await call("DELETE", `/api/settings/sessions/${latest.row.id}`, { token: tokenFor(alice, laptop) });
  assert.equal(result.status, 200, JSON.stringify(result.json));
  await wait(300);

  assert.equal(await isSessionActive(alice.id, phone), false);
  assert.ok((await prisma.refreshToken.findUniqueOrThrow({ where: { id: older.row.id } })).revokedAt);
  assert.equal(phoneSocket.closed, true);
  assert.equal(laptopSocket.closed, false);
  assert.equal(await isSessionActive(alice.id, laptop), true);
});

test("ending another account's session is refused", async () => {
  const theirs = await addSession(adult.id, `theirs-${RUN}`);
  const result = await call("DELETE", `/api/settings/sessions/${theirs.row.id}`, { token: tokenFor(alice) });
  assert.equal(result.status, 404);
  assert.equal((await prisma.refreshToken.findUniqueOrThrow({ where: { id: theirs.row.id } })).revokedAt, null);
});

test("a date of birth on file can't be changed to an under-18 one from a session", async () => {
  const session = await addSession(adult.id, `adult-${RUN}`);
  const result = await call("POST", "/api/age-verification/attest", { token: tokenFor(adult), body: { birthdate: "2015-01-01", confirm: true } });
  assert.equal(result.status, 400);
  assert.equal(result.json?.underage, undefined);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: adult.id }, select: { birthdate: true, deletionScheduledFor: true, ageVerificationLevel: true } });
  assert.equal(user.birthdate?.toISOString().slice(0, 10), "1990-01-01");
  assert.equal(user.deletionScheduledFor, null);
  assert.equal(user.ageVerificationLevel, "ATTESTED");
  assert.equal((await prisma.refreshToken.findUniqueOrThrow({ where: { id: session.row.id } })).revokedAt, null);
});

test("a first date of birth under 18 still closes the account", async () => {
  useSockets([]);
  const result = await call("POST", "/api/age-verification/attest", { token: tokenFor(noDate), body: { birthdate: "2015-01-01", confirm: true } });
  assert.equal(result.status, 403);
  assert.equal(result.json?.underage, true);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: noDate.id }, select: { deletionScheduledFor: true } });
  assert.ok(user.deletionScheduledFor);
});

test("signing out other devices keeps this device by its session, even with a just-rotated cookie", async () => {
  const desk = `desk-${RUN}`;
  const away = `away-${RUN}`;
  // This device's cookie still names its previous row (another tab rotated it a moment ago).
  const previous = await addSession(alice.id, desk, { revoked: true });
  const current = await addSession(alice.id, desk);
  const elsewhere = await addSession(alice.id, away);
  useSockets([fakeSocket(desk), fakeSocket(away)]);

  const result = await call("DELETE", "/api/settings/sessions", { token: tokenFor(alice, desk), cookie: `nf_refresh=${previous.raw}` });
  assert.equal(result.status, 200, JSON.stringify(result.json));
  assert.equal((await prisma.refreshToken.findUniqueOrThrow({ where: { id: current.row.id } })).revokedAt, null);
  assert.ok((await prisma.refreshToken.findUniqueOrThrow({ where: { id: elsewhere.row.id } })).revokedAt);
});
