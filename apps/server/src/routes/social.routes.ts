import { Router } from "express";
import xss from "xss";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { evaluateAchievements } from "../lib/achievements.js";
import { createNotification } from "../lib/notifications.js";
import { badgeKeysFromRow, profileBadgeSelect } from "../lib/profile-badges.js";
import { pageLimit } from "../lib/pagination.js";
import { getIo } from "../lib/realtime.js";
import { isOwnImageUploadUrl, isOwnUploadUrl } from "../lib/storage.js";
import { requireAuth } from "../middleware/auth.js";
import { requireCsrf } from "../middleware/csrf.js";
import { messageRateLimit } from "../middleware/rate-limit.js";

/** Follows, posts/clips, and the public profile summary used by the Profile page. */
export const socialRouter = Router();

socialRouter.use(requireAuth);
socialRouter.use(requireCsrf);

const createPostSchema = z.object({
  kind: z.enum(["POST", "CLIP"]).default("POST"),
  content: z.string().trim().min(1).max(2000),
  mediaUrl: z.string().url().optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
});

/** Video files the feed plays inline (it loads their first frames as soon as the post is shown). */
const DIRECT_VIDEO_PATH = /\.(mp4|webm|mov|m4v)$/i;

/**
 * What's wrong with a post's media link, or null when it's fine. Feeds load media for everyone who scrolls
 * past, so anything fetched on sight must come from our own uploads; an outside link would log every viewer
 * (a tracking pixel). A post's picture is shown inline, so it must be our upload. A clip from YouTube, Twitch
 * and the like loads only when clicked, so any web link is fine there, but a bare video file plays inline and
 * must be ours too.
 */
export function postMediaProblem(kind: "POST" | "CLIP", mediaUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(mediaUrl);
  } catch {
    return "That link isn't a web address.";
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "That link isn't a web address.";
  if (kind === "POST") return isOwnImageUploadUrl(mediaUrl) ? null : "Post pictures must be uploaded to Nexus Forge.";
  if (DIRECT_VIDEO_PATH.test(parsed.pathname) && !isOwnUploadUrl(mediaUrl)) return "Upload video files to Nexus Forge, or link to the clip on YouTube, Twitch, Kick or Streamable.";
  return null;
}

const postInclude = {
  author: { select: { id: true, username: true, displayName: true, avatar: true, isStaff: true, isPartner: true, isCreator: true } },
  _count: { select: { likes: true, comments: true } },
} as const;

async function attachLiked<T extends { id: string }>(posts: T[], userId: string) {
  if (!posts.length) return posts.map((post) => ({ ...post, liked: false }));
  const likes = await prisma.postLike.findMany({
    where: { userId, postId: { in: posts.map((post) => post.id) } },
    select: { postId: true },
  });
  const liked = new Set(likes.map((like) => like.postId));
  return posts.map((post) => ({ ...post, liked: liked.has(post.id) }));
}

// ---------------------------------------------------------------------------
// Profile summary
// ---------------------------------------------------------------------------

socialRouter.get("/users/:userId/summary", async (req, res) => {
  const userId = req.params.userId === "me" ? req.user!.id : req.params.userId;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      displayName: true,
      avatar: true,
      banner: true,
      bio: true,
      clanTag: true,
      status: true,
      premium: true,
      premiumTier: true,
      isStaff: true,
      isRep: true,
      isPartner: true,
      isCreator: true,
      creatorStatus: true,
      livePlatform: true,
      liveStreamTitle: true,
      liveStreamUrl: true,
      liveGameCategory: true,
      liveViewerCount: true,
      liveStartedAt: true,
      ageVerificationLevel: true,
      reputation: true,
      socialLinks: true,
      avatarConfig: true,
      loadout: true,
      createdAt: true,
      lastSeenAt: true,
      _count: { select: { followers: true, following: true, posts: true, medals: true, memberships: true } },
      ...profileBadgeSelect,
    },
  });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const badges = badgeKeysFromRow(user);

  const friendship =
    userId === req.user!.id
      ? null
      : await prisma.friend.findFirst({
          where: { OR: [{ senderId: req.user!.id, receiverId: userId }, { senderId: userId, receiverId: req.user!.id }] },
          select: { id: true, status: true, senderId: true, blockedById: true },
        });
  const [isFollowing, followsYou, reputationAccount] = await Promise.all([
    userId === req.user!.id
      ? Promise.resolve(false)
      : prisma.follow.findUnique({ where: { followerId_followingId: { followerId: req.user!.id, followingId: userId } } }).then(Boolean),
    userId === req.user!.id
      ? Promise.resolve(false)
      : prisma.follow.findUnique({ where: { followerId_followingId: { followerId: userId, followingId: req.user!.id } } }).then(Boolean),
    prisma.economyAccount.findUnique({ where: { userId_currencyType: { userId, currencyType: "FR" } }, select: { balance: true } }),
  ]);

  const points = Number(reputationAccount?.balance ?? 0n) + user.reputation;

  // The equipped emote plays on the profile card, and the worn gear is drawn on the avatar.
  const loadout = (user.loadout as Record<string, string | undefined> | null) ?? {};
  const emoteId = loadout.EMOTE;
  const wornIds = Object.entries(loadout)
    .filter(([slot, id]) => slot !== "EMOTE" && typeof id === "string")
    .map(([, id]) => id as string);

  const cosmeticFields = { id: true, key: true, name: true, description: true, rarity: true, color: true, metadata: true, slot: true } as const;
  const [profileEmote, equippedCosmetics] = await Promise.all([
    emoteId ? prisma.cosmeticItem.findUnique({ where: { id: emoteId }, select: cosmeticFields }) : Promise.resolve(null),
    wornIds.length ? prisma.cosmeticItem.findMany({ where: { id: { in: wornIds } }, select: cosmeticFields }) : Promise.resolve([]),
  ]);

  res.json({
    user: { ...user, loadout: undefined, emailVerified: undefined, medals: undefined, badges, points, profileEmote, equippedCosmetics },
    isSelf: userId === req.user!.id,
    isFollowing,
    followsYou,
    // Someone else's block on you is theirs: you just see no relationship.
    friendship:
      friendship && !(friendship.status === "BLOCKED" && friendship.blockedById && friendship.blockedById !== req.user!.id)
        ? { id: friendship.id, status: friendship.status, incoming: friendship.senderId === userId }
        : null,
    blockedByMe: Boolean(friendship && friendship.status === "BLOCKED" && friendship.blockedById === req.user!.id),
  });
});

/** Past and current broadcasts for a profile's Streams tab. */
socialRouter.get("/users/:userId/streams", async (req, res) => {
  const userId = req.params.userId === "me" ? req.user!.id : req.params.userId;
  const streams = await prisma.streamSession.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    take: 30,
    select: { id: true, platform: true, title: true, game: true, url: true, startedAt: true, endedAt: true, peakViewers: true },
  });
  res.json({ streams });
});

// ---------------------------------------------------------------------------
// Follows
// ---------------------------------------------------------------------------

socialRouter.post("/follow/:userId", async (req, res) => {
  const targetId = req.params.userId;
  if (targetId === req.user!.id) {
    res.status(400).json({ error: "You cannot follow yourself" });
    return;
  }
  const target = await prisma.user.findUnique({ where: { id: targetId, deletedAt: null }, select: { id: true } });
  if (!target) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const existing = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId: req.user!.id, followingId: targetId } },
  });
  if (existing) {
    res.json({ following: true });
    return;
  }

  await prisma.follow.create({ data: { followerId: req.user!.id, followingId: targetId } });
  void createNotification({
    userId: targetId,
    type: "SYSTEM",
    title: "New follower",
    body: `${req.user!.username} started following you.`,
    data: { followerId: req.user!.id },
  }).catch(() => undefined);

  res.status(201).json({ following: true });
  void evaluateAchievements(targetId);
});

socialRouter.delete("/follow/:userId", async (req, res) => {
  await prisma.follow.deleteMany({ where: { followerId: req.user!.id, followingId: req.params.userId } });
  res.json({ following: false });
});

socialRouter.get("/users/:userId/followers", async (req, res) => {
  const userId = req.params.userId === "me" ? req.user!.id : req.params.userId;
  const rows = await prisma.follow.findMany({
    where: { followingId: userId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { follower: { select: { id: true, username: true, displayName: true, avatar: true, status: true } } },
  });
  res.json({ users: rows.map((row) => row.follower) });
});

socialRouter.get("/users/:userId/following", async (req, res) => {
  const userId = req.params.userId === "me" ? req.user!.id : req.params.userId;
  const rows = await prisma.follow.findMany({
    where: { followerId: userId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { following: { select: { id: true, username: true, displayName: true, avatar: true, status: true } } },
  });
  res.json({ users: rows.map((row) => row.following) });
});

// ---------------------------------------------------------------------------
// Posts and clips
// ---------------------------------------------------------------------------

socialRouter.get("/posts", async (req, res) => {
  const authorId = typeof req.query.authorId === "string" ? (req.query.authorId === "me" ? req.user!.id : req.query.authorId) : undefined;
  const kind = req.query.kind === "CLIP" || req.query.kind === "POST" ? req.query.kind : undefined;
  const scope = req.query.scope === "following" ? "following" : "all";

  let authorFilter: { in: string[] } | string | undefined = authorId;
  if (!authorId && scope === "following") {
    const following = await prisma.follow.findMany({ where: { followerId: req.user!.id }, select: { followingId: true } });
    authorFilter = { in: [...following.map((entry) => entry.followingId), req.user!.id] };
  }

  // Cursor paging for the feed: pass the last post's id as ?cursor= to get older posts.
  const cursor = typeof req.query.cursor === "string" && /^[0-9a-f-]{36}$/i.test(req.query.cursor) ? req.query.cursor : undefined;
  const limit = pageLimit(req.query.limit, 20, 50);

  const rows = await prisma.post.findMany({
    where: {
      ...(authorFilter ? { authorId: authorFilter } : {}),
      ...(kind ? { kind } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: postInclude,
  });
  const posts = rows.slice(0, limit);

  res.json({ posts: await attachLiked(posts, req.user!.id), nextCursor: rows.length > limit ? posts[posts.length - 1].id : null });
});

socialRouter.post("/posts", async (req, res) => {
  const parsed = createPostSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }
  const mediaProblem = parsed.data.mediaUrl ? postMediaProblem(parsed.data.kind, parsed.data.mediaUrl) : null;
  if (mediaProblem) {
    res.status(400).json({ error: mediaProblem });
    return;
  }

  const post = await prisma.post.create({
    data: {
      authorId: req.user!.id,
      kind: parsed.data.kind,
      content: xss(parsed.data.content),
      mediaUrl: parsed.data.mediaUrl,
      tags: (parsed.data.tags ?? []).map((tag) => tag.replace(/^#/, "").toLowerCase()),
    },
    include: postInclude,
  });

  res.status(201).json({ post: { ...post, liked: false } });
  void evaluateAchievements(req.user!.id);
});

socialRouter.delete("/posts/:id", async (req, res) => {
  const post = await prisma.post.findUnique({ where: { id: req.params.id }, select: { id: true, authorId: true } });
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }
  const isPrivileged = req.user!.appRole === "ADMIN" || req.user!.appRole === "OWNER" || req.user!.appRole === "EXEC";
  if (post.authorId !== req.user!.id && !isPrivileged) {
    res.status(403).json({ error: "You cannot delete this post" });
    return;
  }
  await prisma.post.delete({ where: { id: post.id } });
  res.json({ ok: true, postId: post.id });
});

socialRouter.post("/posts/:id/like", async (req, res) => {
  const post = await prisma.post.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }
  const existing = await prisma.postLike.findUnique({ where: { postId_userId: { postId: post.id, userId: req.user!.id } } });
  if (existing) {
    await prisma.postLike.delete({ where: { id: existing.id } });
  } else {
    await prisma.postLike.create({ data: { postId: post.id, userId: req.user!.id } });
  }
  const count = await prisma.postLike.count({ where: { postId: post.id } });
  res.json({ liked: !existing, likes: count });
});

// ---------------------------------------------------------------------------
// Comments on posts
// ---------------------------------------------------------------------------

const commentAuthorSelect = { id: true, username: true, displayName: true, avatar: true, isStaff: true } as const;
const commentSchema = z.object({ content: z.string().trim().min(1).max(1000) });

function canModerate(role: string | undefined) {
  return role === "ADMIN" || role === "OWNER" || role === "EXEC";
}

socialRouter.get("/posts/:id/comments", async (req, res) => {
  const post = await prisma.post.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }
  const comments = await prisma.postComment.findMany({
    where: { postId: post.id },
    orderBy: { createdAt: "asc" },
    take: 200,
    include: { author: { select: commentAuthorSelect } },
  });
  res.json({ comments });
});

socialRouter.post("/posts/:id/comments", messageRateLimit, async (req, res) => {
  const parsed = commentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Write a comment (up to 1,000 characters)." });
    return;
  }
  const post = await prisma.post.findUnique({ where: { id: req.params.id }, select: { id: true, authorId: true, content: true } });
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }
  const comment = await prisma.postComment.create({
    data: { postId: post.id, authorId: req.user!.id, content: xss(parsed.data.content) },
    include: { author: { select: commentAuthorSelect } },
  });
  if (post.authorId !== req.user!.id) {
    void createNotification({
      userId: post.authorId,
      type: "SYSTEM",
      title: `@${comment.author.username} commented on your post`,
      body: comment.content.slice(0, 140),
      data: { kind: "post-comment", postId: post.id, commentId: comment.id },
    }).catch(() => undefined);
  }
  res.status(201).json({ comment });
});

/** The commenter, the post's author, or staff can remove a comment. */
socialRouter.delete("/comments/:id", async (req, res) => {
  const comment = await prisma.postComment.findUnique({ where: { id: req.params.id }, select: { id: true, authorId: true, post: { select: { authorId: true } } } });
  if (!comment) {
    res.status(404).json({ error: "Comment not found" });
    return;
  }
  const allowed = comment.authorId === req.user!.id || comment.post.authorId === req.user!.id || canModerate(req.user!.appRole);
  if (!allowed) {
    res.status(403).json({ error: "You can't delete this comment" });
    return;
  }
  await prisma.postComment.delete({ where: { id: comment.id } });
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Presence status chosen by the user (Online / Idle / Do not disturb)
// ---------------------------------------------------------------------------

socialRouter.put("/status", async (req, res) => {
  const parsed = z.object({ status: z.enum(["ONLINE", "IDLE", "DND", "INVISIBLE"]) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  // Invisible: you're connected, but everyone else sees you offline.
  const shown = parsed.data.status === "INVISIBLE" ? "OFFLINE" : parsed.data.status;
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: { status: shown, chosenStatus: shown, lastSeenAt: new Date() },
    select: { id: true, status: true },
  });
  const memberships = await prisma.forgeMember.findMany({ where: { userId: user.id }, select: { forgeId: true } });
  try {
    const io = getIo();
    for (const { forgeId } of memberships) io.to(`forge:${forgeId}`).emit("presence:changed", { forgeId, userId: user.id, status: user.status });
  } catch {
    // realtime not ready
  }
  res.json({ status: user.status, chosen: parsed.data.status });
});

// ---------------------------------------------------------------------------
// Live status
// ---------------------------------------------------------------------------

const liveSchema = z.object({
  live: z.boolean(),
  platform: z.enum(["Twitch", "Kick", "YouTube", "TikTok", "Nexus Forge"]).optional(),
  title: z.string().trim().max(140).optional(),
  // http(s) only: z.url() alone accepts javascript: links, and this one is shown to followers.
  url: z.string().url().max(2048).refine((value) => /^https?:\/\//i.test(value), "Use an http(s) link").optional(),
  game: z.string().trim().max(80).optional(),
});

socialRouter.put("/live", async (req, res) => {
  const parsed = liveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }
  if (parsed.data.live) {
    const gate = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { ageVerificationLevel: true } });
    if (!gate || gate.ageVerificationLevel === "NONE") {
      res.status(403).json({ error: "Confirm you are 18 or older before going live", code: "AGE_REQUIRED" });
      return;
    }
  }
  const before = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { creatorStatus: true, liveViewerCount: true } });
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: parsed.data.live
      ? {
          isCreator: true,
          creatorStatus: "LIVE",
          livePlatform: parsed.data.platform ?? "Nexus Forge",
          liveStreamTitle: parsed.data.title || null,
          liveStreamUrl: parsed.data.url || null,
          liveGameCategory: parsed.data.game || null,
          liveStartedAt: new Date(),
          activityType: "STREAMING",
          activityStatus: parsed.data.title ? `Streaming: ${parsed.data.title}` : "Streaming",
        }
      : { creatorStatus: "OFFLINE", liveViewerCount: 0, liveStartedAt: null, activityType: null, activityStatus: null },
    select: { id: true, username: true, displayName: true, creatorStatus: true, livePlatform: true, liveStreamTitle: true, liveStreamUrl: true, liveGameCategory: true, liveStartedAt: true },
  });
  res.json({ live: user });
  if (parsed.data.live) void evaluateAchievements(user.id);

  // Stream history: open a session when going live, close the open one when going offline.
  void (async () => {
    if (parsed.data.live && before?.creatorStatus !== "LIVE") {
      await prisma.streamSession.create({
        data: { userId: user.id, platform: user.livePlatform ?? "Nexus Forge", title: user.liveStreamTitle, game: user.liveGameCategory, url: user.liveStreamUrl },
      });
    } else if (parsed.data.live) {
      await prisma.streamSession.updateMany({
        where: { userId: user.id, endedAt: null },
        data: { title: user.liveStreamTitle, game: user.liveGameCategory, url: user.liveStreamUrl, platform: user.livePlatform ?? "Nexus Forge" },
      });
    } else {
      await prisma.streamSession.updateMany({ where: { userId: user.id, endedAt: null }, data: { endedAt: new Date() } });
    }
  })().catch(() => undefined);

  if (parsed.data.live) {
    // Live alert to followers (each follower's notification preferences are honoured in createNotification).
    void (async () => {
      const followers = await prisma.follow.findMany({ where: { followingId: user.id }, select: { followerId: true } });
      const name = user.displayName || user.username;
      await Promise.all(
        followers.map((entry) =>
          createNotification({
            userId: entry.followerId,
            type: "LIVE",
            title: `${name} is live`,
            body: user.liveStreamTitle ? `${user.liveStreamTitle}${user.liveGameCategory ? ` · ${user.liveGameCategory}` : ""}` : `Streaming now on ${user.livePlatform ?? "Nexus Forge"}`,
            data: { creatorId: user.id, url: user.liveStreamUrl },
          }).catch(() => undefined),
        ),
      );
    })();
  }
});
