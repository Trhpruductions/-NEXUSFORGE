import { randomBytes, randomUUID } from "node:crypto";
import { prisma } from "./prisma.js";
import { hashPassword } from "./password.js";
import { sendEmail } from "./delivery.js";
import { deleteDocument, isAdult } from "./age-verification.js";
import { disconnectUserSockets } from "./realtime.js";
import { deleteStoredFile, ownedProfileImageKey } from "./storage.js";
import { stripeClient } from "./stripe.js";
import { createNotification } from "./notifications.js";

/**
 * Account deletion, Discord-style: the user asks, every session is signed out, and the
 * account is wiped after a grace period unless they sign back in and cancel.
 *
 * "Wiped" means anonymised rather than the row being dropped. Their chat messages stay
 * in the channels and DMs they were part of (shown as a deleted user) so other people's
 * conversations still make sense, and coin ledgers stay balanced; everything that
 * identifies them, and everything only they would want, is removed.
 */

export const DELETION_GRACE_DAYS = 14;
const SWEEP_MS = 60 * 60_000;

export type DeletionBlocker = { kind: "forges" | "bots" | "billing"; message: string; items: Array<{ id: string; name: string }> };

/** Things that must be handed over or ended first, so deleting one account can't break other people's servers. */
export async function deletionBlockers(userId: string): Promise<DeletionBlocker[]> {
  const [forges, bots, billing] = await Promise.all([
    prisma.forge.findMany({ where: { ownerId: userId }, select: { id: true, name: true } }),
    prisma.botApp.findMany({ where: { ownerId: userId }, select: { id: true, name: true } }),
    // A subscription already set to end at the close of its period doesn't block: nothing more will be charged.
    prisma.billingSubscription.findMany({ where: { userId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] }, cancelAtPeriodEnd: false }, select: { id: true, tier: true } }).catch(() => []),
  ]);
  const blockers: DeletionBlocker[] = [];
  if (forges.length) blockers.push({ kind: "forges", message: "Transfer ownership of these forges, or delete them, first.", items: forges });
  if (bots.length) blockers.push({ kind: "bots", message: "Delete the bot apps you own first (Developer portal).", items: bots });
  if (billing.length) {
    blockers.push({ kind: "billing", message: "Cancel your active subscription first.", items: billing.map((sub) => ({ id: sub.id, name: String(sub.tier) })) });
  }
  return blockers;
}

/** Why an account is being deleted: the person asked, or they said they are under 18 (the minimum age). */
export type DeletionReason = "requested" | "underage";

export async function scheduleDeletion(userId: string, reason: DeletionReason = "requested") {
  const now = new Date();
  const scheduledFor = new Date(now.getTime() + DELETION_GRACE_DAYS * 24 * 60 * 60_000);
  const user = await prisma.user.update({
    where: { id: userId },
    data: { deletionRequestedAt: now, deletionScheduledFor: scheduledFor },
    select: { email: true, username: true },
  });
  // Sign out everywhere: the next sign-in is the moment to change your mind.
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
  // Someone under 18 can't sign in to cancel a paid plan, so it stops renewing now.
  if (reason === "underage") await stopRenewals(userId);
  void disconnectUserSockets(userId, { reason: "account_deletion_scheduled" }).catch((error) => console.error("[DELETION] socket revocation failed", error));
  const lines =
    reason === "underage"
      ? [
          `Hi ${user.username},`,
          "",
          `Nexus Forge Gaming is only for people aged 18 and over. Because the date of birth given for this account is under 18, the account has been locked and will be deleted on ${scheduledFor.toUTCString()}.`,
          "",
          "If the date of birth was entered by mistake and you are 18 or over, contact support before then. You may be asked to verify your age.",
        ]
      : [
          `Hi ${user.username},`,
          "",
          `Your account is scheduled to be deleted on ${scheduledFor.toUTCString()}.`,
          "You've been signed out on every device.",
          "",
          "Changed your mind? Sign in before then and choose \"Keep my account\".",
          "If you didn't ask for this, sign in now, cancel it, and change your password.",
        ];
  void sendEmail(user.email, "Your Nexus Forge Gaming account is scheduled for deletion", lines.join("\n")).catch(() => undefined);
  return scheduledFor;
}

/**
 * Sets the person's Stripe subscriptions to end at the close of the period already paid for, so nothing more is
 * charged (that also clears the "billing" blocker). Store subscriptions (Apple, Google...) can only be ended by the
 * person or the store, so staff are told. Never throws: a failure is logged for staff.
 */
export async function stopRenewals(userId: string): Promise<number> {
  let stopped = 0;
  try {
    const subscriptions = await prisma.billingSubscription.findMany({
      where: { userId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] }, cancelAtPeriodEnd: false },
      select: { id: true, provider: true, providerSubscriptionId: true },
    });
    for (const subscription of subscriptions) {
      if (subscription.provider !== "STRIPE" || !stripeClient) {
        console.warn(`[ACCOUNT] STAFF ACTION NEEDED: could not stop the ${subscription.provider} subscription ${subscription.id} of under-18 account ${userId}`);
        continue;
      }
      try {
        await stripeClient.subscriptions.update(subscription.providerSubscriptionId, { cancel_at_period_end: true });
        await prisma.billingSubscription.update({ where: { id: subscription.id }, data: { cancelAtPeriodEnd: true } });
        stopped += 1;
      } catch (error) {
        console.warn(`[ACCOUNT] STAFF ACTION NEEDED: Stripe refused to stop subscription ${subscription.id} of under-18 account ${userId}`, error instanceof Error ? error.message : error);
      }
    }
  } catch (error) {
    console.warn(`[ACCOUNT] could not look up subscriptions of under-18 account ${userId}`, error instanceof Error ? error.message : error);
  }
  return stopped;
}

/** Tells Nexus Forge staff (owners and admins) in the app; a log line alone is easy to miss. */
async function notifyStaff(title: string, body: string, data: Record<string, unknown>) {
  const staff = await prisma.user.findMany({ where: { appRole: { in: ["OWNER", "ADMIN"] }, deletedAt: null }, select: { id: true }, take: 20 });
  await Promise.all(staff.map((member) => createNotification({ userId: member.id, type: "SYSTEM", title, body, data }).catch(() => undefined)));
}

export async function cancelDeletion(userId: string) {
  await prisma.user.update({ where: { id: userId }, data: { deletionRequestedAt: null, deletionScheduledFor: null } });
}

/** Carries out the deletion. Safe to call twice. */
export async function anonymizeUser(userId: string) {
  const existing = await prisma.user.findUnique({ where: { id: userId }, select: { deletedAt: true, email: true, username: true, avatar: true, banner: true } });
  if (!existing || existing.deletedAt) return;
  const tag = randomBytes(4).toString("hex");
  const now = new Date();

  // ID-verification photos are normally deleted once reviewed; remove any still waiting
  // for review, and the verification records themselves.
  const verifications = await prisma.ageVerification.findMany({ where: { userId }, select: { documentPath: true, selfiePath: true } });
  for (const entry of verifications) {
    await deleteDocument(entry.documentPath);
    if (entry.selfiePath) await deleteDocument(entry.selfiePath);
  }
  await prisma.ageVerification.deleteMany({ where: { userId } });

  await prisma.$transaction([
    // Sessions, codes and keys: nothing left that can act as them.
    prisma.refreshToken.deleteMany({ where: { userId } }),
    prisma.verificationCode.deleteMany({ where: { userId } }),
    prisma.pushSubscription.deleteMany({ where: { userId } }),
    prisma.webhookSubscription.deleteMany({ where: { userId } }),
    prisma.oAuthClient.deleteMany({ where: { userId } }),
    // Social graph and personal state.
    prisma.friend.deleteMany({ where: { OR: [{ senderId: userId }, { receiverId: userId }] } }),
    prisma.follow.deleteMany({ where: { OR: [{ followerId: userId }, { followingId: userId }] } }),
    prisma.forgeMember.deleteMany({ where: { userId } }),
    prisma.notification.deleteMany({ where: { userId } }),
    prisma.channelReadState.deleteMany({ where: { userId } }),
    prisma.avatarPreset.deleteMany({ where: { userId } }),
    prisma.postLike.deleteMany({ where: { userId } }),
    prisma.savedMessage.deleteMany({ where: { userId } }),
    prisma.discordLinkCode.deleteMany({ where: { userId } }),
    // Notes they wrote, and other people's notes about an account that no longer exists.
    prisma.userNote.deleteMany({ where: { OR: [{ authorId: userId }, { targetId: userId }] } }),
    // Their own feed posts and comments are profile content, not conversation: removed.
    prisma.postComment.deleteMany({ where: { authorId: userId } }),
    prisma.post.deleteMany({ where: { authorId: userId } }),
    // Moderation records stay (they explain past decisions), but no longer name the person.
    prisma.messageReport.updateMany({ where: { authorId: userId }, data: { authorUsername: DELETED_LABEL } }),
    prisma.forgeAuditEntry.updateMany({ where: { targetId: userId }, data: { targetLabel: DELETED_LABEL } }),
    prisma.user.update({
      where: { id: userId },
      data: {
        username: `deleted_user_${tag}`,
        email: `deleted+${randomUUID()}@deleted.invalid`,
        password: await hashPassword(randomBytes(32).toString("hex")),
        avatar: null,
        discordUserId: null,
        discordLinkedAt: null,
        banner: null,
        bio: null,
        displayName: null,
        clanTag: null,
        status: "OFFLINE",
        chosenStatus: "OFFLINE",
        currentActivity: null,
        activityDetails: null,
        activityType: null,
        activityStatus: null,
        activityMetadata: undefined,
        socialLinks: undefined,
        avatarConfig: undefined,
        loadout: undefined,
        loadoutPresets: undefined,
        privacySettings: undefined,
        preferences: undefined,
        isCreator: false,
        isFeatured: false,
        creatorStatus: "OFFLINE",
        livePlatform: null,
        liveStreamTitle: null,
        liveStreamUrl: null,
        liveGameCategory: null,
        liveViewerCount: 0,
        liveStartedAt: null,
        phoneNumber: null,
        phoneVerified: false,
        twoFactorEnabled: false,
        twoFactorChannels: [],
        totpSecretEnc: null,
        totpPendingEnc: null,
        totpEnabledAt: null,
        totpLastStep: null,
        totpRecoveryHashes: [],
        emailVerifyToken: null,
        emailVerifyExpires: null,
        resetToken: null,
        resetTokenExpires: null,
        birthdate: null,
        lastSeenAt: null,
        deletedAt: now,
        deletionScheduledFor: null,
      },
    }),
  ]);
  // Json columns can't be set to SQL NULL through `undefined`; clear them explicitly.
  await prisma.$executeRaw`UPDATE "User" SET "activityMetadata" = NULL, "socialLinks" = NULL, "avatarConfig" = NULL, "loadout" = NULL, "loadoutPresets" = NULL, "privacySettings" = NULL, "preferences" = NULL WHERE "id" = ${userId}`;

  // Profile pictures are files, not just database fields: remove them from storage too. Only files under this
  // user's own profile prefix are touched.
  for (const url of [existing.avatar, existing.banner]) {
    const key = url ? ownedProfileImageKey(url, userId) : null;
    if (key) await deleteStoredFile(key).catch((error) => console.error("[ACCOUNT] picture removal failed", userId, error));
  }
  await deleteBillingCustomers(userId);

  void sendEmail(
    existing.email,
    "Your Nexus Forge Gaming account has been deleted",
    `Hi ${existing.username},\n\nAs you asked, your Nexus Forge Gaming account has now been deleted. Messages you sent in servers and DMs remain, shown as from a deleted user.\n`,
  ).catch(() => undefined);
  console.log(`[ACCOUNT] user ${userId} anonymised`);
}

const DELETED_LABEL = "Deleted user";

/**
 * Deletes the person's customer record at the payment provider (it holds their email address). Our own billing
 * records stay for accounting, without anything that points back to a live customer. Never throws.
 */
async function deleteBillingCustomers(userId: string) {
  if (!stripeClient) return;
  const rows: Array<{ providerCustomerId: string }> = await prisma.billingSubscription.findMany({ where: { userId }, select: { providerCustomerId: true } }).catch(() => []);
  for (const customerId of new Set(rows.map((row) => row.providerCustomerId).filter((id) => id?.startsWith("cus_")))) {
    await stripeClient.customers.del(customerId).catch((error: unknown) => {
      // Already deleted at Stripe counts as done.
      if ((error as { code?: string }).code !== "resource_missing") console.error("[ACCOUNT] payment customer removal failed", userId, error);
    });
  }
}

/** How long a deletion waits when something still blocks it, before checking again (and telling the person). */
export const BLOCKED_DELETION_RETRY_DAYS = 7;

/** Hourly: carry out deletions whose grace period has ended. */
export function startDeletionSweeper() {
  const tick = async () => {
    try {
      const due = await prisma.user.findMany({
        where: { deletedAt: null, deletionScheduledFor: { lte: new Date() } },
        select: { id: true },
        take: 50,
      });
      for (const { id } of due) {
        // Re-check at the last moment: a blocker (say, a newly created forge) means wait. The date moves on by a
        // week and the person is told why, so a deletion is never put off silently or retried every hour.
        const blockers = await deletionBlockers(id);
        if (blockers.length) {
          await postponeBlockedDeletion(id, blockers).catch((error) => console.error("[ACCOUNT] postpone failed", id, error));
          continue;
        }
        await anonymizeUser(id).catch((error) => console.error("[ACCOUNT] anonymise failed", id, error));
      }
    } catch (error) {
      console.error("[ACCOUNT] deletion sweep failed", error);
    }
  };
  void tick();
  return setInterval(tick, SWEEP_MS);
}

export async function postponeBlockedDeletion(userId: string, blockers: DeletionBlocker[]) {
  const next = new Date(Date.now() + BLOCKED_DELETION_RETRY_DAYS * 24 * 60 * 60_000);
  const user = await prisma.user.update({ where: { id: userId }, data: { deletionScheduledFor: next }, select: { email: true, username: true, birthdate: true } });
  const kinds = blockers.map((blocker) => blocker.kind).join(", ");
  if (user.birthdate && !isAdult(user.birthdate)) {
    // An under-18 account can't sign in to clear these, so asking them to would only repeat every week.
    // Staff must hand over the forges, remove the bots or end the subscription.
    console.warn(`[ACCOUNT] STAFF ACTION NEEDED: under-18 account ${userId} can't be deleted until staff clear: ${kinds}`);
    // A plan that slipped through (or was bought later) is stopped here too.
    if (blockers.some((blocker) => blocker.kind === "billing")) await stopRenewals(userId);
    await notifyStaff(
      "An under-18 account is waiting to be deleted",
      `${user.username} said they are under 18, but their account can't be deleted until staff deal with: ${kinds}. We'll check again on ${next.toUTCString()}.`,
      { kind: "underage-deletion-blocked", userId, blockers: blockers.map((blocker) => blocker.kind) },
    ).catch(() => undefined);
    return next;
  }
  console.warn(`[ACCOUNT] deletion of ${userId} waits: ${kinds}`);
  void sendEmail(
    user.email,
    "Your Nexus Forge Gaming account deletion is waiting",
    [
      `Hi ${user.username},`,
      "",
      "Your account couldn't be deleted yet:",
      ...blockers.map((blocker) => `- ${blocker.message} (${blocker.items.map((item) => item.name).join(", ")})`),
      "",
      `We'll try again on ${next.toUTCString()}. Sign in to sort these out, or choose "Keep my account" to cancel the deletion.`,
    ].join("\n"),
  ).catch(() => undefined);
  return next;
}
