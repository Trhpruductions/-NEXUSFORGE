import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "socket.io";
import { removeLostChannelAccess } from "../src/lib/access-recheck.js";
import { ensureLegalPolicies, LEGAL_DRAFT_REVISION, readLegalDraft } from "../src/lib/legal-policies.js";
import { confirmVoiceJoin, joinChannelRoom } from "../src/lib/room-access.js";
import { emitVoiceOccupancy, voiceOccupancyForMember } from "../src/lib/voice-visibility.js";
import { signAccessToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { resetIoForTests, setIo } from "../src/lib/realtime.js";
import { resetStagesForTests, stageJoin, stageSnapshot } from "../src/lib/stage.js";
import { joinVoice, resetVoiceOccupancyForTests, voiceMembers } from "../src/lib/voice-occupancy.js";
import { forgeManagementRouter } from "../src/routes/forge-management.routes.js";
import { globalErrorHandler } from "../src/middleware/error-handler.js";
import { assertNotLiveDatabase } from "./helpers/live-database-guard.js";

// Taking a permission or role away, or making a channel private, used to leave people in the rooms they had already
// joined: their open connection kept receiving the channel's messages and stayed in the call until they reconnected.
// Writes three users, forges and their roles (removed afterwards), so never against the live database.
assertNotLiveDatabase();

const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const owner = { id: randomUUID(), username: `acc_o_${RUN}`.slice(0, 32) };
const alex = { id: randomUUID(), username: `acc_a_${RUN}`.slice(0, 32) };
const blair = { id: randomUUID(), username: `acc_b_${RUN}`.slice(0, 32) };

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/forges", forgeManagementRouter);
app.use(globalErrorHandler);
const server = app.listen(0, "127.0.0.1");
const tokens: Record<string, string> = {};

type FakeSocket = { data: { user: { id: string } }; rooms: Set<string> };
let sockets: FakeSocket[] = [];
let sent: Array<{ room: string | string[]; event: string; payload: unknown }> = [];
const inRooms = (rooms: string | string[]) => sockets.filter((socket) => [rooms].flat().some((room) => socket.rooms.has(room)));
/** Only the parts of socket.io the routes and the re-check use. */
const fakeIo = {
  to: (room: string | string[]) => ({ emit: (event: string, payload: unknown) => sent.push({ room, event, payload }) }),
  in: (rooms: string | string[]) => ({
    fetchSockets: async () => inRooms(rooms),
    socketsLeave: (leaving: string[]) => inRooms(rooms).forEach((socket) => leaving.forEach((room) => socket.rooms.delete(room))),
  }),
} as unknown as Server;

/** A forge with a private text and voice channel opened by the Keys role (and, for managers, by manageChannels). */
let forgeId = "";
let roles = { keys: "", staff: "" };
let channels = { text: "", voice: "", open: "" };

async function connect(user: { id: string }) {
  const socket: FakeSocket = {
    data: { user: { id: user.id } },
    rooms: new Set([`user:${user.id}`, `forge:${forgeId}`, `channel:${channels.text}`, `channel:${channels.open}`, `voice:${channels.voice}`]),
  };
  sockets.push(socket);
  joinVoice(channels.voice, user.id, randomUUID());
  return socket;
}

async function give(user: { id: string }, ...roleIds: string[]) {
  const member = await prisma.forgeMember.findUniqueOrThrow({ where: { userId_forgeId: { userId: user.id, forgeId } } });
  await prisma.memberRole.createMany({ data: roleIds.map((roleId) => ({ forgeMemberId: member.id, roleId })) });
}

async function call(method: string, path: string, body?: unknown, as = owner) {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/api/forges/${forgeId}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokens[as.id]}`, Cookie: "nf_csrf=t", "x-csrf-token": "t" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  assert.equal(response.status, 200, JSON.stringify(json));
}

/** The re-check runs after the response, so give it a moment to finish. */
async function settle(done: () => boolean = () => false) {
  const deadline = Date.now() + 3000;
  while (!done() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 20));
  await new Promise((resolve) => setTimeout(resolve, 150));
}

const privateRooms = (socket: FakeSocket) => [`channel:${channels.text}`, `voice:${channels.voice}`].filter((room) => socket.rooms.has(room));
const toldToHangUp = (user: { id: string }) => sent.some((message) => message.room === `user:${user.id}` && message.event === "voice:force-leave");

function assertRemoved(socket: FakeSocket) {
  const userId = socket.data.user.id;
  assert.deepEqual(privateRooms(socket), [], "left the private text and voice rooms");
  assert.ok(socket.rooms.has(`channel:${channels.open}`), "public channels are untouched");
  assert.ok(socket.rooms.has(`forge:${forgeId}`));
  assert.ok(!voiceMembers(channels.voice).includes(userId), "off the voice member list");
  assert.ok(toldToHangUp({ id: userId }));
}

function assertKept(socket: FakeSocket) {
  assert.equal(privateRooms(socket).length, 2);
  assert.ok(voiceMembers(channels.voice).includes(socket.data.user.id));
  assert.ok(!toldToHangUp({ id: socket.data.user.id }));
}

before(async () => {
  await once(server, "listening");
  for (const user of [owner, alex, blair]) {
    await prisma.user.create({ data: { id: user.id, username: user.username, email: `${user.username}@example.test`, password: "not-a-login", birthdate: new Date("1990-01-01") } });
    tokens[user.id] = signAccessToken({ sub: user.id, username: user.username, email: `${user.username}@example.test`, jti: randomUUID() });
  }
});

beforeEach(async () => {
  sockets = [];
  sent = [];
  resetVoiceOccupancyForTests();
  resetStagesForTests();
  setIo(fakeIo);
  forgeId = randomUUID();
  roles = { keys: randomUUID(), staff: randomUUID() };
  channels = { text: randomUUID(), voice: randomUUID(), open: randomUUID() };
  await prisma.forge.create({ data: { id: forgeId, name: "Access test forge", ownerId: owner.id, inviteCode: randomUUID().slice(0, 16) } });
  await prisma.role.createMany({
    data: [
      { id: roles.keys, forgeId, name: "Keys", color: "#ffffff", position: 1, permissions: {} },
      { id: roles.staff, forgeId, name: "Staff", color: "#ffffff", position: 2, permissions: { manageChannels: true } },
    ],
  });
  await prisma.channel.createMany({
    data: [
      { id: channels.text, forgeId, name: "secret", isPrivate: true, allowedRoleIds: [roles.keys] },
      { id: channels.voice, forgeId, name: "Secret voice", type: "VOICE", isPrivate: true, allowedRoleIds: [roles.keys] },
      { id: channels.open, forgeId, name: "general" },
    ],
  });
  for (const user of [owner, alex, blair]) await prisma.forgeMember.create({ data: { userId: user.id, forgeId } });
});

after(async () => {
  resetIoForTests();
  resetVoiceOccupancyForTests();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.forge.deleteMany({ where: { ownerId: { in: [owner.id, alex.id, blair.id] } } });
  await prisma.user.deleteMany({ where: { id: { in: [owner.id, alex.id, blair.id] } } });
  await prisma.$disconnect();
});

test("taking the view permission off a role removes its holders, on every device", async () => {
  await give(alex, roles.staff);
  await give(blair, roles.staff, roles.keys);
  const phone = await connect(alex);
  const laptop = await connect(alex);
  const stillAllowed = await connect(blair);

  await call("PATCH", `/roles/${roles.staff}`, { permissions: { manageChannels: false } });
  await settle(() => privateRooms(phone).length === 0 && privateRooms(laptop).length === 0);

  assertRemoved(phone);
  assertRemoved(laptop);
  assertKept(stillAllowed);
});

test("taking manageForge off a role counts too, as it includes seeing every channel", async () => {
  await prisma.role.update({ where: { id: roles.staff }, data: { permissions: { manageForge: true } } });
  await give(alex, roles.staff);
  const socket = await connect(alex);

  await call("PATCH", `/roles/${roles.staff}`, { permissions: { manageForge: false } });
  await settle(() => privateRooms(socket).length === 0);

  assertRemoved(socket);
});

test("removing a role from a member removes them, and no one else", async () => {
  await give(alex, roles.keys);
  await give(blair, roles.keys);
  const socket = await connect(alex);
  const other = await connect(blair);

  await call("PUT", `/members/${alex.id}/roles`, { roleIds: [] });
  await settle(() => privateRooms(socket).length === 0);

  assertRemoved(socket);
  assertKept(other);
});

test("a member who still has another way in keeps access", async () => {
  await give(alex, roles.keys, roles.staff);
  const socket = await connect(alex);

  await call("PUT", `/members/${alex.id}/roles`, { roleIds: [roles.staff] });
  await settle();

  assertKept(socket);
});

test("deleting a role removes the people who only had access through it", async () => {
  await give(alex, roles.keys);
  await give(blair, roles.staff);
  const socket = await connect(alex);
  const manager = await connect(blair);

  await call("DELETE", `/roles/${roles.keys}`);
  await settle(() => privateRooms(socket).length === 0);

  assertRemoved(socket);
  assertKept(manager);
});

test("changing who a private channel is open to removes the others from that channel only", async () => {
  await give(alex, roles.keys);
  const socket = await connect(alex);

  await call("PATCH", `/channels/${channels.text}`, { allowedRoleIds: [] });
  await settle(() => !socket.rooms.has(`channel:${channels.text}`));

  assert.ok(!socket.rooms.has(`channel:${channels.text}`));
  assert.ok(socket.rooms.has(`voice:${channels.voice}`), "the voice channel still lists the role");
});

test("making a channel private removes people from it", async () => {
  const socket = await connect(alex);

  await call("PATCH", `/channels/${channels.open}`, { isPrivate: true });
  await settle(() => !socket.rooms.has(`channel:${channels.open}`));

  assert.ok(!socket.rooms.has(`channel:${channels.open}`));
});

test("handing over ownership takes the old owner out of channels their roles don't open", async () => {
  const socket = await connect(owner);
  const heir = await connect(alex);
  await give(alex, roles.keys);

  await call("POST", "/transfer", { userId: alex.id, confirmName: "Access test forge" });
  await settle(() => privateRooms(socket).length === 0);

  assertRemoved(socket);
  assertKept(heir);
});

test("a re-check limited to other people leaves a socket alone", async () => {
  const socket = await connect(alex); // holds no role, so would be removed if checked

  await removeLostChannelAccess(forgeId, { userIds: [blair.id] });
  assertKept(socket);
  await removeLostChannelAccess(forgeId, { userIds: [] });
  assertKept(socket);
});

/** A public stage these people are on; moderators are marked as the gateway would mark them when they joined. */
async function openStage(...moderators: Array<{ id: string }>) {
  const { id } = await prisma.channel.create({ data: { forgeId, name: "Town hall", type: "STAGE" } });
  for (const user of moderators) stageJoin(id, user.id, true);
  return id;
}

const stageUpdates = (channelId: string) => sent.filter((message) => message.room === `voice:${channelId}` && message.event === "stage:state");

test("losing a moderating permission on a role ends stage moderation at once", async () => {
  await give(alex, roles.staff);
  const stageId = await openStage(alex, owner);

  await call("PATCH", `/roles/${roles.staff}`, { permissions: { manageChannels: false } });
  await settle(() => stageUpdates(stageId).length > 0);

  assert.deepEqual(stageSnapshot(stageId).moderators, [owner.id]);
  assert.ok(stageSnapshot(stageId).speakers.includes(alex.id), "still on stage, where a moderator can move them down");
  assert.deepEqual(stageUpdates(stageId).at(-1)!.payload, { channelId: stageId, ...stageSnapshot(stageId) });
});

test("removing or deleting the moderating role does the same, unless another role still allows it", async () => {
  await prisma.role.update({ where: { id: roles.keys }, data: { permissions: { moderateChat: true } } });
  await give(alex, roles.staff, roles.keys);
  await give(blair, roles.staff);
  const stageId = await openStage(alex, blair);

  await call("PUT", `/members/${alex.id}/roles`, { roleIds: [roles.keys] });
  await settle();
  assert.deepEqual(stageSnapshot(stageId).moderators.sort(), [alex.id, blair.id].sort(), "Keys still moderates");

  await call("DELETE", `/roles/${roles.staff}`);
  await settle(() => !stageSnapshot(stageId).moderators.includes(blair.id));
  assert.deepEqual(stageSnapshot(stageId).moderators, [alex.id]);

  await call("PUT", `/members/${alex.id}/roles`, { roleIds: [] });
  await settle(() => stageSnapshot(stageId).moderators.length === 0);
  assert.deepEqual(stageSnapshot(stageId).moderators, []);
});

test("the previous owner stops moderating stages after handing over", async () => {
  const stageId = await openStage(owner);

  await call("POST", "/transfer", { userId: alex.id, confirmName: "Access test forge" });
  await settle(() => stageSnapshot(stageId).moderators.length === 0);

  assert.deepEqual(stageSnapshot(stageId).moderators, []);
});

test("deleting a voice channel takes everyone out of the call", async () => {
  await give(alex, roles.keys);
  const member = await connect(alex);
  const host = await connect(owner);

  await call("DELETE", `/channels/${channels.voice}`);

  assert.deepEqual(voiceMembers(channels.voice), []);
  for (const socket of [member, host]) {
    assert.ok(!socket.rooms.has(`voice:${channels.voice}`));
    assert.ok(socket.rooms.has(`channel:${channels.text}`), "other channels are untouched");
    const hangUp = sent.find((message) => message.room === `user:${socket.data.user.id}` && message.event === "voice:force-leave");
    assert.deepEqual(hangUp?.payload, { channelIds: [channels.voice], reason: "deleted" });
  }
});

test("access lost while a text channel join is in flight takes the socket back out", async () => {
  await give(alex, roles.keys);
  const rooms = new Set<string>();
  const socket = {
    // The role is taken away between the access check and the socket arriving in the room.
    join: async (room: string) => {
      await prisma.memberRole.deleteMany({ where: { roleId: roles.keys } });
      rooms.add(room);
    },
    leave: (room: string) => void rooms.delete(room),
  };

  await joinChannelRoom(socket, alex.id, channels.text);
  assert.deepEqual([...rooms], []);

  await give(alex, roles.keys);
  await joinChannelRoom({ join: (room: string) => void rooms.add(room), leave: socket.leave }, alex.id, channels.text);
  assert.deepEqual([...rooms], [`channel:${channels.text}`]);
});

test("a voice join is undone, or loses stage moderation, if access changed while joining", async () => {
  await give(alex, roles.keys);
  const kept = await connect(alex);
  const late = await connect(blair); // holds no role: what it was let in on is already gone

  assert.equal(await confirmVoiceJoin(alex.id, channels.voice), true);
  assertKept(kept);
  assert.equal(await confirmVoiceJoin(blair.id, channels.voice), false);
  assert.ok(!late.rooms.has(`voice:${channels.voice}`));
  assert.ok(!voiceMembers(channels.voice).includes(blair.id));
  assert.ok(toldToHangUp(blair));

  const stageId = await openStage(blair, owner); // marked moderator from stale roles
  assert.equal(await confirmVoiceJoin(blair.id, stageId), true);
  assert.equal(await confirmVoiceJoin(owner.id, stageId), true);
  assert.deepEqual(stageSnapshot(stageId).moderators, [owner.id]);
});

test("a private voice channel's occupants are listed only for people who can see it", async () => {
  await give(alex, roles.keys);
  await connect(alex);

  const forViewer = await voiceOccupancyForMember(alex.id, forgeId);
  assert.deepEqual(forViewer, [{ channelId: channels.voice, userIds: [alex.id] }]);
  assert.deepEqual(await voiceOccupancyForMember(blair.id, forgeId), []);
  assert.equal(await voiceOccupancyForMember(randomUUID(), forgeId), null);
});

test("private voice occupancy is sent to viewers only, public occupancy to the forge", async () => {
  await give(alex, roles.keys);
  await connect(alex);

  await emitVoiceOccupancy(fakeIo, forgeId, channels.voice);
  const [privately] = sent.splice(0);
  assert.deepEqual([...(privately.room as string[])].sort(), [`user:${owner.id}`, `user:${alex.id}`].sort());
  assert.deepEqual(privately.payload, { forgeId, channelId: channels.voice, userIds: [alex.id], count: 1 });

  await prisma.channel.update({ where: { id: channels.voice }, data: { isPrivate: false } });
  await emitVoiceOccupancy(fakeIo, forgeId, channels.voice);
  assert.equal(sent[0].room, `forge:${forgeId}`);
});

test("a legal draft that matches the published text isn't loaded for review again", async () => {
  const slug = "cookies";
  const content = readLegalDraft(slug)!;
  await ensureLegalPolicies();
  const policy = await prisma.legalPolicy.findUniqueOrThrow({ where: { slug } });
  // As after the owner publishes this text and the revision is bumped for other files.
  await prisma.legalPolicyVersion.updateMany({ where: { policyId: policy.id, status: { in: ["DRAFT", "IN_REVIEW", "PUBLISHED"] } }, data: { status: "ARCHIVED" } });
  const latest = await prisma.legalPolicyVersion.findFirstOrThrow({ where: { policyId: policy.id }, orderBy: { version: "desc" } });
  const published = await prisma.legalPolicyVersion.create({ data: { policyId: policy.id, version: latest.version + 1, status: "PUBLISHED", content, createdById: "system" } });
  await prisma.legalAuditEntry.deleteMany({ where: { policySlug: slug, details: { path: ["revision"], equals: LEGAL_DRAFT_REVISION } } });

  try {
    await ensureLegalPolicies();

    const newer = await prisma.legalPolicyVersion.count({ where: { policyId: policy.id, version: { gt: published.version } } });
    assert.equal(newer, 0);
    const log = await prisma.legalAuditEntry.findFirst({ where: { versionId: published.id, action: "draft.load" } });
    assert.ok(log);
  } finally {
    // Leave no published policy behind: sign-up tests would then require accepting it.
    await prisma.legalPolicyVersion.delete({ where: { id: published.id } });
    await prisma.legalAuditEntry.deleteMany({ where: { versionId: published.id } });
  }
});
