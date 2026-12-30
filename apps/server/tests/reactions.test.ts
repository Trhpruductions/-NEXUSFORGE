import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "socket.io";
import { signAccessToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { resetIoForTests, setIo } from "../src/lib/realtime.js";
import {
  MAX_DISTINCT_REACTIONS_PER_MESSAGE,
  MAX_REACTIONS_PER_USER_PER_MESSAGE,
  parseReaction,
  reactionLimitProblem,
} from "../src/lib/reactions.js";
import { messagesRouter } from "../src/routes/messages.routes.js";
import { globalErrorHandler } from "../src/middleware/error-handler.js";
import { assertNotLiveDatabase } from "./helpers/live-database-guard.js";

// Reactions used to accept any 1-32 character string, as many different ones per message as anyone liked, so a
// script could hang text, markup or invisible characters under messages. Writes two users, a forge, a channel and
// a message (removed afterwards), so never against the live database.
assertNotLiveDatabase();

test("real emoji are accepted as reactions, including the app's own picker and quick reactions", () => {
  const accepted = [
    // The quick reactions and the composer picker in the web app.
    "👍", "❤️", "😂", "🔥", "🎮", "👀", "🕹️", "⚔️", "🛡️", "✅", "💯", "🙏",
    // Skin tones, joined sequences, keycaps, flags, the flags of UK nations, text-style pictographs.
    "👍🏽", "👨‍👩‍👧‍👦", "🏳️‍🌈", "🏳️‍⚧️", "❤️‍🔥", "🧑🏽‍💻", "👁️‍🗨️", "🧑🏽‍🤝‍🧑🏿", "👩🏽‍❤️‍💋‍👨🏿",
    "1️⃣", "#️⃣", "*️⃣", "🇺🇸", "🇬🇧", "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "©️", "❤",
  ];
  for (const emoji of accepted) assert.deepEqual(parseReaction(emoji), { kind: "unicode" }, `${emoji} should be a reaction`);
});

test("a forge emoji token is recognised, in the :name: form the app sends", () => {
  assert.deepEqual(parseReaction(":gg_wp:"), { kind: "custom", name: "gg_wp" });
  assert.deepEqual(parseReaction(":ab:"), { kind: "custom", name: "ab" });
  for (const token of [":A:", ":x:", `:${"a".repeat(31)}:`, "<:name:123>", ":bad-name:", ": spaced :"]) {
    assert.equal(parseReaction(token), null, `${token} is not a forge emoji token`);
  }
});

test("text, markup, invisible characters and several emoji at once are refused", () => {
  const refused = [
    "", "a", "hello", "1", "#", "<b>x</b>", "<img src=x onerror=alert(1)>", "javascript:alert(1)",
    "👍👍", "😀😃", " 👍", "👍 ", "👍\n",
    // Zero-width characters alone, around an emoji, or inside one.
    "​", "‍", "﻿", "👍​", "​👍", "‍👍", "👍‍", "👍‌👍",
    // Combining marks stacked on an emoji (one grapheme, still not an emoji), and text-style selectors.
    "👍́", "👍́́́", "❤︎",
    // Half a flag, three regional indicators, two flags glued together.
    "🇺", "🇺🇸🇬", "🇺🇸🇬🇧",
    // Longer joined sequences than any real emoji.
    "👨‍👩‍👧‍👦‍👦", "😀‍😀‍😀‍😀‍😀‍😀", "👍‍👍‍👍‍👍‍👍‍👍‍👍‍👍",
    // Right-to-left override and other format characters.
    "‮👍", "👍⁦",
  ];
  for (const value of refused) assert.equal(parseReaction(value), null, `${JSON.stringify(value)} should be refused`);
  assert.equal(parseReaction(undefined), null);
  assert.equal(parseReaction(42), null);
  assert.equal(parseReaction("👍".repeat(20)), null, "too long");
});

test("a message holds a limited number of different reactions, and each person a limited number on it", () => {
  const twenty = Array.from({ length: MAX_DISTINCT_REACTIONS_PER_MESSAGE }, (_, i) => `:emoji_${i}:`);
  assert.equal(reactionLimitProblem({ emoji: "👍", messageEmojis: twenty.slice(1), userReactionCount: 0 }), null);
  assert.match(reactionLimitProblem({ emoji: "👍", messageEmojis: twenty, userReactionCount: 0 }) ?? "", /different reactions/);
  // Adding to a reaction that's already there is still fine on a full message.
  assert.equal(reactionLimitProblem({ emoji: ":emoji_3:", messageEmojis: [...twenty, ":emoji_3:"], userReactionCount: 0 }), null);
  assert.match(reactionLimitProblem({ emoji: ":emoji_3:", messageEmojis: twenty, userReactionCount: MAX_REACTIONS_PER_USER_PER_MESSAGE }) ?? "", /up to/);
  assert.equal(reactionLimitProblem({ emoji: "👍", messageEmojis: [], userReactionCount: MAX_REACTIONS_PER_USER_PER_MESSAGE - 1 }), null);
});

// --- the route ---------------------------------------------------------------------------------------------------

const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const owner = { id: randomUUID(), username: `rx_o_${RUN}`.slice(0, 32) };
const guest = { id: randomUUID(), username: `rx_g_${RUN}`.slice(0, 32) };
const forgeId = randomUUID();
const channelId = randomUUID();
const messageId = randomUUID();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/messages", messagesRouter);
app.use(globalErrorHandler);
const server = app.listen(0, "127.0.0.1");
const tokens: Record<string, string> = {};

before(async () => {
  await once(server, "listening");
  // The route announces changes to the channel room; nothing listens here.
  setIo({ to: () => ({ emit: () => true }) } as unknown as Server);
  for (const user of [owner, guest]) {
    await prisma.user.create({ data: { id: user.id, username: user.username, email: `${user.username}@example.test`, password: "not-a-login", birthdate: new Date("1990-01-01") } });
    tokens[user.id] = signAccessToken({ sub: user.id, username: user.username, email: `${user.username}@example.test`, jti: randomUUID() });
  }
  await prisma.forge.create({ data: { id: forgeId, name: "Reaction test", ownerId: owner.id, inviteCode: `rx${RUN}`.slice(0, 16) } });
  await prisma.forgeMember.createMany({ data: [{ userId: owner.id, forgeId }, { userId: guest.id, forgeId }] });
  await prisma.channel.create({ data: { id: channelId, forgeId, name: "general" } });
  await prisma.message.create({ data: { id: messageId, channelId, authorId: owner.id, content: "react to me" } });
  await prisma.forgeEmoji.create({ data: { forgeId, name: "gg_wp", imageUrl: "https://example.test/gg.png", creatorId: owner.id } });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  resetIoForTests();
  await prisma.forge.deleteMany({ where: { id: forgeId } });
  await prisma.user.deleteMany({ where: { id: { in: [owner.id, guest.id] } } });
  await prisma.$disconnect();
});

async function react(as: { id: string }, emoji: unknown) {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/api/messages/${messageId}/reactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokens[as.id]}`, Cookie: "nf_csrf=t", "x-csrf-token": "t" },
    body: JSON.stringify({ emoji }),
  });
  return { status: response.status, json: (await response.json().catch(() => null)) as { active?: boolean; code?: string; error?: string } | null };
}

test("the route refuses text and markup, and accepts emoji and the forge's own emoji", async () => {
  assert.equal((await react(guest, "hello")).status, 400);
  assert.equal((await react(guest, "<b>x</b>")).status, 400);
  assert.equal((await react(guest, "👍​")).status, 400);
  assert.equal((await react(guest, ":not_here:")).status, 400, "a forge emoji that doesn't exist");
  const thumbs = await react(guest, "👍");
  assert.equal(thumbs.status, 200);
  assert.equal(thumbs.json?.active, true);
  assert.equal((await react(guest, ":gg_wp:")).status, 200);
  assert.equal(await prisma.messageReaction.count({ where: { messageId } }), 2);
});

test("a reaction saved before the check existed can still be taken off", async () => {
  await prisma.messageReaction.create({ data: { messageId, userId: guest.id, emoji: "old junk" } });
  const removed = await react(guest, "old junk");
  assert.equal(removed.status, 200);
  assert.equal(removed.json?.active, false);
  assert.equal(await prisma.messageReaction.count({ where: { messageId, emoji: "old junk" } }), 0);
});

test("the route caps one person's reactions on a message, and the different reactions a message holds", async () => {
  await prisma.messageReaction.deleteMany({ where: { messageId } });
  const faces = ["😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂", "🙂", "🙃", "😉", "😊", "😇", "🥰", "😍", "🤩", "😘", "😗", "😚", "😙", "😋"];
  for (const emoji of faces.slice(0, MAX_REACTIONS_PER_USER_PER_MESSAGE)) assert.equal((await react(guest, emoji)).status, 200, emoji);
  const overUser = await react(guest, faces[MAX_REACTIONS_PER_USER_PER_MESSAGE]);
  assert.equal(overUser.status, 400);
  assert.equal(overUser.json?.code, "REACTION_LIMIT");
  assert.match(overUser.json?.error ?? "", /up to/);

  // Other people fill the message up to the limit of different reactions.
  await prisma.messageReaction.createMany({
    data: faces.slice(MAX_REACTIONS_PER_USER_PER_MESSAGE, MAX_DISTINCT_REACTIONS_PER_MESSAGE).map((emoji) => ({ messageId, userId: randomUUID(), emoji })),
  });
  const overMessage = await react(owner, faces[MAX_DISTINCT_REACTIONS_PER_MESSAGE]);
  assert.equal(overMessage.status, 400, "a 21st different reaction");
  assert.equal(overMessage.json?.code, "REACTION_LIMIT");
  assert.match(overMessage.json?.error ?? "", /different reactions/);
  // Joining a reaction that's already there still works on a full message.
  assert.equal((await react(owner, faces[0])).status, 200);
  assert.equal(new Set((await prisma.messageReaction.findMany({ where: { messageId }, select: { emoji: true } })).map((row) => row.emoji)).size, MAX_DISTINCT_REACTIONS_PER_MESSAGE);
});
