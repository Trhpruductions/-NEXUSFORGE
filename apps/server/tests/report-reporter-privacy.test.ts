import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { signAccessToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { reportForReviewer, reportsRouter } from "../src/routes/reports.routes.js";
import { globalErrorHandler } from "../src/middleware/error-handler.js";
import { assertNotLiveDatabase } from "./helpers/live-database-guard.js";

// A forge's report queue named the member who sent each report (reporter and reporterId) to the forge's own
// moderators, who may be the people reported or their friends. Only platform staff should learn who reported.
// Writes four users, a forge, a channel and two reports (removed afterwards), so never against the live database.
assertNotLiveDatabase();

test("only platform staff see who sent a report", () => {
  const users = new Map([
    ["reporter-1", { id: "reporter-1", username: "reporter" }],
    ["mod-1", { id: "mod-1", username: "mod" }],
  ]);
  const report = { id: "r1", reporterId: "reporter-1", handledById: "mod-1", reason: "SPAM" };
  const forStaff = reportForReviewer(report, users, true);
  assert.deepEqual(forStaff.reporter, { id: "reporter-1", username: "reporter" });
  assert.equal(forStaff.reporterId, "reporter-1");
  const forModerator = reportForReviewer(report, users, false);
  assert.equal(forModerator.reporter, null);
  assert.equal("reporterId" in forModerator, false);
  // Who handled it and the report itself are still there.
  assert.deepEqual(forModerator.handledBy, { id: "mod-1", username: "mod" });
  assert.equal(forModerator.reason, "SPAM");
});

const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const owner = { id: randomUUID(), username: `rp_o_${RUN}`.slice(0, 32) };
const reporter = { id: randomUUID(), username: `rp_r_${RUN}`.slice(0, 32) };
const author = { id: randomUUID(), username: `rp_a_${RUN}`.slice(0, 32) };
const staff = { id: randomUUID(), username: `rp_s_${RUN}`.slice(0, 32) };
const forgeId = randomUUID();
const channelId = randomUUID();
const reportIds = [randomUUID(), randomUUID()];

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/reports", reportsRouter);
app.use(globalErrorHandler);
const server = app.listen(0, "127.0.0.1");
const tokens: Record<string, string> = {};

before(async () => {
  await once(server, "listening");
  for (const user of [owner, reporter, author, staff]) {
    await prisma.user.create({
      data: { id: user.id, username: user.username, email: `${user.username}@example.test`, password: "not-a-login", birthdate: new Date("1990-01-01"), ...(user === staff ? { appRole: "MODERATOR" } : {}) },
    });
    tokens[user.id] = signAccessToken({ sub: user.id, username: user.username, email: `${user.username}@example.test`, jti: randomUUID() });
  }
  await prisma.forge.create({ data: { id: forgeId, name: "Report privacy", ownerId: owner.id, inviteCode: `rp${RUN}`.slice(0, 16) } });
  await prisma.forgeMember.createMany({ data: [owner, reporter, author].map((user) => ({ userId: user.id, forgeId })) });
  await prisma.channel.create({ data: { id: channelId, forgeId, name: "general" } });
  for (const id of reportIds) {
    await prisma.messageReport.create({
      data: {
        id,
        reporterId: reporter.id,
        kind: "CHANNEL",
        messageId: randomUUID(),
        forgeId,
        channelId,
        authorId: author.id,
        authorUsername: author.username,
        contentSnapshot: `rude ${RUN}`,
        reason: "HARASSMENT",
      },
    });
  }
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.messageReport.deleteMany({ where: { id: { in: reportIds } } });
  await prisma.forge.deleteMany({ where: { id: forgeId } });
  await prisma.user.deleteMany({ where: { id: { in: [owner.id, reporter.id, author.id, staff.id] } } });
  await prisma.$disconnect();
});

async function call(method: string, path: string, as: { id: string }, body?: unknown) {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/api/reports${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokens[as.id]}`, Cookie: "nf_csrf=t", "x-csrf-token": "t" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, text: await response.text() };
}

test("a forge moderator's report queue doesn't name the reporter", async () => {
  const queue = await call("GET", `/forge/${forgeId}?status=ALL`, owner);
  assert.equal(queue.status, 200);
  const reports = (JSON.parse(queue.text) as { reports: Array<Record<string, unknown>> }).reports.filter((report) => reportIds.includes(report.id as string));
  assert.equal(reports.length, 2);
  for (const report of reports) {
    assert.equal(report.reporter, null);
    assert.equal("reporterId" in report, false);
  }
  assert.equal(queue.text.includes(reporter.id), false, "the reporter's id appears nowhere in the answer");
  assert.equal(queue.text.includes(reporter.username), false, "nor their username");
});

test("handling a report as a forge moderator doesn't name the reporter either", async () => {
  const handled = await call("PATCH", `/${reportIds[0]}`, owner, { status: "DISMISSED" });
  assert.equal(handled.status, 200);
  assert.equal(handled.text.includes(reporter.id), false);
});

test("platform staff still see who sent the report", async () => {
  const queue = await call("GET", "/staff?status=ALL", staff);
  assert.equal(queue.status, 200);
  const report = (JSON.parse(queue.text) as { reports: Array<{ id: string; reporterId?: string; reporter: { username: string } | null }> }).reports.find((row) => row.id === reportIds[1]);
  assert.equal(report?.reporterId, reporter.id);
  assert.equal(report?.reporter?.username, reporter.username);
});
