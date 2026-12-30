import { prisma } from "./prisma.js";
import { deleteStoredFile, ownedAttachmentKey } from "./storage.js";

/** The attachment URLs stored on a message (a JSON array of links). */
export function attachmentUrls(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** True while something else still shows this file: another message, DM or post by the same person, or a report. */
async function stillUsed(url: string, authorId: string): Promise<boolean> {
  const [message, dm, post, report] = await Promise.all([
    prisma.message.findFirst({ where: { authorId, attachments: { array_contains: [url] } }, select: { id: true } }),
    prisma.directMessage.findFirst({ where: { authorId, attachments: { array_contains: [url] } }, select: { id: true } }),
    prisma.post.findFirst({ where: { mediaUrl: url }, select: { id: true } }),
    // A report keeps its copy of the attachments as evidence for the moderators.
    prisma.messageReport.findFirst({ where: { attachmentsSnapshot: { has: url } }, select: { id: true } }),
  ]);
  return Boolean(message || dm || post || report);
}

/**
 * After a message or DM is deleted, delete the files its author uploaded for it. Only the author's own uploads are
 * touched (never a link to someone else's file), and a file still shown somewhere else stays. Call it after the row
 * is gone. Returns the keys deleted.
 */
export async function removeDeletedAttachments(attachments: unknown, authorId: string | null | undefined): Promise<string[]> {
  if (!authorId) return [];
  const removed: string[] = [];
  for (const url of new Set(attachmentUrls(attachments))) {
    const key = ownedAttachmentKey(url, authorId);
    if (!key) continue;
    try {
      if (await stillUsed(url, authorId)) continue;
      await deleteStoredFile(key);
      removed.push(key);
    } catch (error) {
      console.warn("[UPLOADS] could not delete a removed message's attachment", key, error instanceof Error ? error.message : error);
    }
  }
  return removed;
}
