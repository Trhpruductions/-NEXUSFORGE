import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma.js";
import { createLocalUploadUrl, localUploadPath, ownedAttachmentKey, writeLocalUpload } from "../src/lib/storage.js";
import { attachmentUrls, removeDeletedAttachments } from "../src/lib/attachment-cleanup.js";
import { assertNotLiveDatabase } from "./helpers/live-database-guard.js";

// Deleting a message or DM left its uploaded files in storage. Now the author's files go with it, unless something
// else still shows them. Writes two users, a forge, messages, a report and a few small files (all removed
// afterwards), so never against the live database.
assertNotLiveDatabase();

const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const author = { id: randomUUID(), username: `att_a_${RUN}`.slice(0, 32) };
const other = { id: randomUUID(), username: `att_b_${RUN}`.slice(0, 32) };
const forgeId = randomUUID();
const channelId = randomUUID();
const reportedMessageId = randomUUID();

async function upload(userId: string, name: string) {
  const link = createLocalUploadUrl({ userId, filename: name, contentType: "image/png", maxBytes: 100 });
  await writeLocalUpload(link.key, Buffer.from("not really a png"));
  return { key: link.key, url: link.fileUrl };
}
const stored = (key: string) => existsSync(localUploadPath(key)!);

let unused: { key: string; url: string };
let reused: { key: string; url: string };
let reported: { key: string; url: string };
let othersFile: { key: string; url: string };

before(async () => {
  for (const user of [author, other]) {
    await prisma.user.create({ data: { id: user.id, username: user.username, email: `${user.username}@example.test`, password: "not-a-login", birthdate: new Date("1990-01-01") } });
  }
  await prisma.forge.create({ data: { id: forgeId, name: "Attachment test forge", ownerId: author.id, inviteCode: `t${RUN}`.slice(0, 16) } });
  await prisma.channel.create({ data: { id: channelId, forgeId, name: "general" } });
  unused = await upload(author.id, "unused.png");
  reused = await upload(author.id, "reused.png");
  reported = await upload(author.id, "reported.png");
  othersFile = await upload(other.id, "theirs.png");
  // Another message by the same author still shows "reused".
  await prisma.message.create({ data: { channelId, authorId: author.id, content: "still here", attachments: [reused.url] } });
  // A report keeps "reported" as evidence.
  await prisma.messageReport.create({
    data: { reporterId: other.id, kind: "CHANNEL", messageId: reportedMessageId, forgeId, channelId, authorId: author.id, contentSnapshot: "bad", attachmentsSnapshot: [reported.url], reason: "SPAM" },
  });
});

after(async () => {
  await prisma.messageReport.deleteMany({ where: { messageId: reportedMessageId } });
  await prisma.forge.deleteMany({ where: { id: forgeId } });
  await prisma.user.deleteMany({ where: { id: { in: [author.id, other.id] } } });
  await prisma.$disconnect();
});

test("only the author's own attachment uploads count as theirs", () => {
  assert.equal(ownedAttachmentKey(unused.url, author.id), unused.key);
  assert.equal(ownedAttachmentKey(othersFile.url, author.id), null);
  assert.equal(ownedAttachmentKey("https://cdn.example/uploads/x.png", author.id), null);
  assert.equal(ownedAttachmentKey(unused.url.replace(`/uploads/${author.id}/`, `/uploads/profiles/${author.id}/`), author.id), null);
  assert.equal(ownedAttachmentKey(unused.url.replace(`/uploads/${author.id}/`, `/uploads/${author.id}/../${other.id}/`), author.id), null);
  assert.deepEqual(attachmentUrls(null), []);
  assert.deepEqual(attachmentUrls(["a", 3, null, "b"]), ["a", "b"]);
});

test("a deleted message's own file is deleted; files still shown elsewhere, or someone else's, stay", async () => {
  const removed = await removeDeletedAttachments([unused.url, reused.url, reported.url, othersFile.url, "https://cdn.example/a.png"], author.id);
  assert.deepEqual(removed, [unused.key]);
  assert.equal(stored(unused.key), false);
  assert.equal(stored(reused.key), true);
  assert.equal(stored(reported.key), true);
  assert.equal(stored(othersFile.key), true);
});

test("a message without an author (bot or webhook) deletes nothing", async () => {
  assert.deepEqual(await removeDeletedAttachments([reused.url], null), []);
  assert.equal(stored(reused.key), true);
});
