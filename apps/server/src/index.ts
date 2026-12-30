// Prisma returns BigInt for money columns; JSON.stringify cannot serialize them. Strings keep precision.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function toJSON(this: bigint) {
  return this.toString();
};

// First import on purpose: from here on every console line gets a timestamp (see lib/log-format.ts).
import "./lib/install-console-timestamps.js";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { Server } from "socket.io";
import { createServer } from "node:http";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { onVoiceRemoved, setIo } from "./lib/realtime.js";
import { createAccessLogger } from "./lib/access-log.js";
import { createShutdown } from "./lib/shutdown.js";
import { stopDailyPulse } from "./lib/daily-pulse.js";
import { pushSubscriptionGuard } from "./middleware/push-subscription-guard.js";
import { cspReportBodyParser, reportBodyParser } from "./middleware/anonymous-limit.js";
import { allowedOriginList, LOCAL_ORIGIN_PATTERN } from "./lib/origins.js";
import { isTimedOut, loadMemberContext, userCanViewChannel } from "./lib/channel-access.js";
import { hasForgePermission } from "./lib/forge-permissions.js";
import { stageJoin, stageRaise, stageSetSpeaker, stageSnapshot, stageSync } from "./lib/stage.js";
import { isAppToken, verifyAccessToken } from "./lib/jwt.js";
import { isSessionActive } from "./lib/sessions.js";
import { globalRateLimit, authRateLimit } from "./middleware/rate-limit.js";
import { authRouter } from "./routes/auth.routes.js";
import { dmsRouter } from "./routes/dms.routes.js";
import { friendsRouter } from "./routes/friends.routes.js";
import { forgesRouter } from "./routes/forges.routes.js";
import { forgeManagementRouter } from "./routes/forge-management.routes.js";
import { readsRouter } from "./routes/reads.routes.js";
import { eventsRouter } from "./routes/events.routes.js";
import { socialRouter } from "./routes/social.routes.js";
import { cosmeticsRouter } from "./routes/cosmetics.routes.js";
import { avatarRouter } from "./routes/avatar.routes.js";
import { discoverRouter } from "./routes/discover.routes.js";
import { homeRouter } from "./routes/home.routes.js";
import { settingsRouter } from "./routes/settings.routes.js";
import { accountRouter } from "./routes/account.routes.js";
import { meRouter } from "./routes/me.routes.js";
import { updatesRouter } from "./routes/updates.routes.js";
import { publicDevelopersRouter } from "./routes/public-developers.routes.js";
import { errorsRouter } from "./routes/errors.routes.js";
import { problemReportsRouter } from "./routes/problem-reports.routes.js";
import { recordError } from "./lib/error-log.js";
import { reportsRouter } from "./routes/reports.routes.js";
import { legalRouter } from "./routes/legal.routes.js";
import { linkPreviewRouter } from "./routes/link-preview.routes.js";
import { threadsRouter } from "./routes/threads.routes.js";
import { webhookExecuteRouter } from "./routes/webhooks.routes.js";
import { ensureLegalPolicies } from "./lib/legal-policies.js";
import { cachedSuspension, loadActiveSuspensions } from "./lib/account-suspension.js";
import { runStartupTask } from "./lib/startup.js";
import { startCleanup } from "./lib/cleanup.js";
import { startStoreBillingSweep } from "./lib/store-billing/sweep.js";
import { warmUpEmailDelivery } from "./lib/delivery.js";
import { startDeletionSweeper } from "./lib/account-deletion.js";
import { startDailyPulse } from "./lib/daily-pulse.js";
import { verificationRouter } from "./routes/verification.routes.js";
import { ageVerificationRouter } from "./routes/age-verification.routes.js";
import { adminAgeRouter } from "./routes/admin-age.routes.js";
import { adminEmailRouter } from "./routes/admin-email.routes.js";
import { emailRouter, emailWebhookHandler } from "./routes/email.routes.js";
import { requireAge, requireAuth } from "./middleware/auth.js";
import { joinVoice, leaveAllVoice, leaveVoice, voiceMembers, voiceOccupancyFor } from "./lib/voice-occupancy.js";
import { startEventReminders } from "./lib/event-reminders.js";
import { ensureAchievementCatalog } from "./lib/achievements.js";
import { ensureCosmeticCatalog } from "./lib/cosmetic-catalog.js";
import { healthRouter } from "./routes/health.routes.js";
import { messagesRouter } from "./routes/messages.routes.js";
import { notificationsRouter } from "./routes/notifications.routes.js";
import { botsRouter } from "./routes/bots.routes.js";
import { searchRouter } from "./routes/search.routes.js";
import { localUploadPutHandler, localUploadsStatic, uploadsRouter } from "./routes/uploads.routes.js";
import { voiceRouter } from "./routes/voice.routes.js";
import { adminRouter } from "./routes/admin.routes.js";
import { profilesRouter } from "./routes/profiles.routes.js";
import { runtimeRouter } from "./routes/runtime.routes.js";
import { developerRouter } from "./routes/developer.routes.js";
import { supportRouter } from "./routes/support.routes.js";
import { oauthRouter } from "./routes/oauth.routes.js";
import { billingRouter, billingWebhookHandler } from "./routes/billing.routes.js";
import { storeBillingRouter } from "./routes/store-billing.routes.js";
import economyRouter from "./routes/economy-routes.js";
import miningRouter from "./routes/mining-routes.js";
import jackpotRouter from "./routes/jackpot.routes.js";
import cryptoRouter from "./routes/crypto.routes.js";
import { ageRouter } from "./routes/age.routes.js";
import { JackpotEngine } from "./lib/jackpot-engine.js";
import { reportDiscordAlert, startDiscordBot, stopDiscordBot } from "./lib/discord-bot.js";
import { discordInteractionHandler } from "./routes/discord.routes.js";
import { globalErrorHandler } from "./middleware/error-handler.js";
import { initializeAuditLogger } from "./utils/audit-logger.js";

const app = express();
// Behind a tunnel or reverse proxy on this machine (cloudflared, nginx), every request
// arrives from 127.0.0.1. Trust X-Forwarded-For only from loopback so req.ip is the real
// visitor (rate limits, session IP prefixes); remote clients can't spoof it.
app.set("trust proxy", "loopback");
const httpServer = createServer(app);

initializeAuditLogger(prisma);

const localOriginPattern = LOCAL_ORIGIN_PATTERN;

const allowedOrigins = allowedOriginList({ clientOrigin: env.CLIENT_ORIGIN, appWebUrl: env.APP_WEB_URL, nodeEnv: env.NODE_ENV });

const hasOnlyLocalConfiguredOrigins =
  allowedOrigins.length > 0 && allowedOrigins.every((origin) => localOriginPattern.test(origin));

function isOriginAllowed(origin?: string) {
  if (!origin) {
    return true;
  }

  if (allowedOrigins.includes(origin)) {
    return true;
  }

  if (env.NODE_ENV !== "production" && localOriginPattern.test(origin)) {
    return true;
  }

  // There used to be a fallback here that let ANY https:// site in when only local
  // origins were configured. With credentialed CORS that lets any website read a signed-in
  // user's API responses. Public addresses (a domain, a tunnel) go in CLIENT_ORIGIN.
  return false;
}

if (env.NODE_ENV === "production" && hasOnlyLocalConfiguredOrigins) {
  console.warn("[cors] Only local origins are allowed. To serve the app from a public address, add it to CLIENT_ORIGIN (comma-separated).");
}

const io = new Server(httpServer, {
  // Largest legitimate message is a WebRTC offer with video (a few KB). The 1 MB default
  // let a client push huge payloads through the relay.
  maxHttpBufferSize: 128 * 1024,
  cors: {
    origin(origin, callback) {
      callback(null, isOriginAllowed(origin));
    },
    credentials: true,
  },
});

app.use(
  cors({
    origin(origin, callback) {
      callback(null, isOriginAllowed(origin));
    },
    credentials: true,
  }),
);
app.use(helmet());
// Access log: timestamped, masked visitor address, and URLs with their tokens removed (lib/access-log.ts).
app.use(createAccessLogger());
app.post("/api/billing/webhook", express.raw({ type: "application/json" }), billingWebhookHandler);
app.post("/api/discord/interactions", express.raw({ type: "application/json" }), discordInteractionHandler);
// Email provider webhook: needs the raw bytes for its HMAC signature, so it sits ahead of express.json().
app.post("/api/email/webhooks", express.raw({ type: "application/json", limit: "64kb" }), emailWebhookHandler);
// Local (no-S3) uploads: the presigned token is the credential, so these sit ahead of the JSON parser and auth.
// The global rate limit applies here too (this route answers before the app-wide limiter below would run).
app.put("/api/uploads/local", globalRateLimit, ...localUploadPutHandler);
app.use("/uploads", ...localUploadsStatic);
// The public report endpoints take input from anyone, signed out too: at most 16 KB there (the app-wide
// parser below allows 10 MB). A body this parser has already read is skipped by the next one.
app.use(["/api/errors/client", "/api/problem-reports"], reportBodyParser);
app.use("/api/errors/csp", cspReportBodyParser);
// ID verification sends the document and an optional selfie as base64 in one JSON body: two 8 MB photos are about
// 22 MB of text, more than the 10 MB app-wide limit, so a normal phone photo pair was refused as "too large".
// Only signed-in people get the bigger limit (checked before a byte is parsed); the router still checks CSRF.
app.post("/api/age-verification/submit", requireAuth, express.json({ limit: "24mb" }));
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use(globalRateLimit);

app.use("/api", healthRouter);
// Push subscriptions (the routes are in auth.routes.ts): known browser push services only, at most 10
// devices per account, and a limit on test sends.
app.use("/api/auth/push-subscriptions", ...pushSubscriptionGuard);
app.use("/api/auth", authRateLimit, authRouter);
app.use("/api/forges", forgesRouter);
app.use("/api/forges", forgeManagementRouter);
app.use("/api/reads", readsRouter);
app.use("/api/events", eventsRouter);
app.use("/api/social", socialRouter);
app.use("/api/cosmetics", requireAuth, requireAge, cosmeticsRouter);
app.use("/api/avatar", avatarRouter);
app.use("/api/discover", discoverRouter);
app.use("/api/home", homeRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/account", accountRouter);
app.use("/api/me", meRouter);
app.use("/api/updates", updatesRouter);
// Public developer section (published updates, public bots): no sign-in required, read only.
app.use("/api/public/developers", publicDevelopersRouter);
app.use("/api/errors", errorsRouter);
app.use("/api/problem-reports", problemReportsRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/legal", legalRouter);
app.use("/api/link-preview", linkPreviewRouter);
app.use("/api/threads", threadsRouter);
app.use("/api/webhooks", webhookExecuteRouter);
app.use("/api/verification", verificationRouter);
app.use("/api/age-verification", ageVerificationRouter);
app.use("/api/admin/age-verification", adminAgeRouter);
app.use("/api/messages", messagesRouter);
app.use("/api/friends", friendsRouter);
app.use("/api/dms", dmsRouter);
app.use("/api/uploads", uploadsRouter);
app.use("/api/search", searchRouter);
app.use("/api/voice", voiceRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/bots", botsRouter);
app.use("/api/developer", developerRouter);
app.use("/api/support", supportRouter);
app.use("/api/oauth", express.urlencoded({ extended: true }), oauthRouter);
app.use("/api/profiles", profilesRouter);
app.use("/api/runtime", runtimeRouter);
app.use("/api/email", emailRouter);
app.use("/api/admin/email", adminEmailRouter);
app.use("/api/admin", adminRouter);
app.use("/api/billing", billingRouter);
app.use("/api/billing", storeBillingRouter);
app.use("/api/economy", requireAuth, requireAge, economyRouter);
app.use("/api/mining", requireAuth, requireAge, miningRouter);
app.use("/api/jackpot", requireAuth, requireAge, jackpotRouter);
app.use("/api/crypto", cryptoRouter);
app.use("/api/age", ageRouter);

app.use(globalErrorHandler);

io.use(async (socket, next) => {
  const raw = socket.handshake.auth?.token;
  if (typeof raw !== "string") {
    return next(new Error("Unauthorized"));
  }

  const token = raw.startsWith("Bearer ") ? raw.slice(7) : raw;
  let payload: ReturnType<typeof verifyAccessToken>;
  try {
    payload = verifyAccessToken(token);
  } catch {
    return next(new Error("Invalid token"));
  }
  // Third-party app tokens can't open a realtime connection (DMs, voice, presence belong to Nexus Forge's own apps).
  if (isAppToken(payload)) return next(new Error("App tokens can't connect here"));
  if (cachedSuspension(payload.sub)) return next(new Error("Account suspended"));
  // A device that was signed out can't reconnect with an access token it got before the sign-out.
  if (payload.sid) {
    try {
      if (!(await isSessionActive(payload.sub, payload.sid))) return next(new Error("Session ended"));
    } catch (error) {
      // The database is busy (say, everyone reconnecting after a restart). Let the token decide, as before this
      // check existed, rather than leave people without chat and voice: it expires within 15 minutes anyway.
      console.warn("[SOCKET] could not check the session; allowing the connection", error instanceof Error ? error.message : error);
    }
  }
  socket.data.jti = payload.jti;
  socket.data.sid = payload.sid;
  socket.data.user = {
    id: payload.sub,
    // Username and Email removed from realtime context for security.
    // Load from DB/Cache if needed for presence logic.
  };
  next();
});

const onlineSockets = new Map<string, number>();

// creatorId -> watching socket ids; socketId -> creators it watches
const streamViewers = new Map<string, Set<string>>();
const socketWatching = new Map<string, Set<string>>();

function unwatch(creatorId: string, socketId: string) {
  const viewers = streamViewers.get(creatorId);
  viewers?.delete(socketId);
  if (viewers && !viewers.size) streamViewers.delete(creatorId);
  socketWatching.get(socketId)?.delete(creatorId);
}

const STALE_LIVE_MS = 10 * 60 * 1000;
async function endStaleLive(userId: string) {
  try {
    const ended = await prisma.user.updateMany({
      where: { id: userId, creatorStatus: "LIVE" },
      data: { creatorStatus: "OFFLINE", liveViewerCount: 0, liveStartedAt: null },
    });
    if (ended.count) {
      await prisma.streamSession.updateMany({ where: { userId, endedAt: null }, data: { endedAt: new Date() } });
      io.emit("live:viewers", { creatorId: userId, count: 0 });
    }
  } catch (error) {
    console.error("[live] ending a stale stream failed", error);
  }
}

async function publishViewerCount(creatorId: string) {
  const count = streamViewers.get(creatorId)?.size ?? 0;
  try {
    await prisma.user.updateMany({ where: { id: creatorId, creatorStatus: "LIVE" }, data: { liveViewerCount: count } });
    await prisma.streamSession.updateMany({ where: { userId: creatorId, endedAt: null, peakViewers: { lt: count } }, data: { peakViewers: count } });
  } catch {
    // best effort
  }
  io.emit("live:viewers", { creatorId, count });
}

const channelForge = new Map<string, string>();
async function forgeIdForChannel(channelId: string) {
  const cached = channelForge.get(channelId);
  if (cached) return cached;
  const channel = await prisma.channel.findUnique({ where: { id: channelId }, select: { forgeId: true } });
  if (channel) channelForge.set(channelId, channel.forgeId);
  return channel?.forgeId ?? null;
}

const LIVEKIT_CONFIGURED = Boolean(env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET && env.LIVEKIT_WS_URL);
const MESH_VOICE_LIMIT = 10;

/**
 * Can this user see the channel (member of its forge, and allowed in if it's private)?
 * Voice also requires a voice-type channel and no active timeout.
 */
async function canAccessChannel(userId: string, channelId: unknown, options: { voice?: boolean } = {}) {
  if (typeof channelId !== "string" || !channelId) return false;
  const view = await userCanViewChannel(userId, channelId).catch(() => null);
  if (!view?.ok || !view.channel) return false;
  if (options.voice && view.channel.type !== "VOICE" && view.channel.type !== "STAGE") return false;
  if (options.voice && isTimedOut(view.member)) return false;
  return true;
}

/** Tell the whole forge how many people are in a voice channel now. */
async function broadcastVoiceOccupancy(channelId: string) {
  const forgeId = await forgeIdForChannel(channelId);
  if (!forgeId) return;
  const userIds = voiceMembers(channelId);
  io.to(`forge:${forgeId}`).emit("voice:occupancy", { forgeId, channelId, userIds, count: userIds.length });
  if (stageChannels.has(channelId)) {
    stageSync(channelId, userIds);
    broadcastStage(channelId);
  }
}

// Kicks, bans, leaving a forge and losing access to a channel take people out of voice on the server
// side (lib/realtime.ts). Tell the forge, so everyone's app drops its connection to them.
onVoiceRemoved((channelId, userId) => {
  void broadcastVoiceOccupancy(channelId).catch((error) => console.error("[realtime] voice occupancy update failed", error));
  io.to(`voice:${channelId}`).emit("voice:presence", { channelId, userId, action: "left" });
});

const SOUNDBOARD_COOLDOWN_MS = 2500;
const soundboardLastPlayed = new Map<string, number>();

/** Stage channels seen so far (their type never changes). */
const stageChannels = new Set<string>();
function broadcastStage(channelId: string) {
  io.to(`voice:${channelId}`).emit("stage:state", { channelId, ...stageSnapshot(channelId) });
}

/** Current occupancy of every voice channel in a forge (seeds the sidebar). */
app.get("/api/forges/:forgeId/voice-occupancy", requireAuth, async (req, res) => {
  const membership = await prisma.forgeMember.findFirst({ where: { forgeId: req.params.forgeId, userId: req.user!.id }, select: { id: true } });
  if (!membership) {
    res.status(403).json({ error: "Not a member of this forge" });
    return;
  }
  const channels = await prisma.channel.findMany({ where: { forgeId: req.params.forgeId, type: { in: ["VOICE", "STAGE"] } }, select: { id: true } });
  res.json({ channels: voiceOccupancyFor(channels.map((channel) => channel.id)) });
});

async function setPresence(userId: string, connection: "ONLINE" | "OFFLINE") {
  try {
    // Connecting shows the status the user picked (Online/Idle/DND, or stays offline when
    // they chose Invisible); disconnecting shows offline. The choice itself is kept in
    // chosenStatus, so it survives reconnects and refreshes.
    let status: "ONLINE" | "IDLE" | "DND" | "OFFLINE" = "OFFLINE";
    if (connection === "ONLINE") {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { chosenStatus: true } });
      status = user?.chosenStatus ?? "ONLINE";
    }
    const result = await prisma.user.updateMany({
      where: { id: userId, NOT: { status } },
      data: { status, lastSeenAt: new Date() },
    });
    if (!result.count) return;
    const memberships = await prisma.forgeMember.findMany({ where: { userId }, select: { forgeId: true } });
    for (const { forgeId } of memberships) {
      io.to(`forge:${forgeId}`).emit("presence:changed", { forgeId, userId, status });
    }
  } catch {
    // presence is best-effort
  }
}

/**
 * Per-connection rate limits (token buckets). Call signalling gets its own, bigger budget:
 * connecting to a room sends a burst of ICE candidates per person. Anything over budget is
 * dropped quietly; a well-behaved app never gets near these numbers.
 */
function socketBucket(capacity: number, refillPerSecond: number) {
  let tokens = capacity;
  let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(capacity, tokens + ((now - last) / 1000) * refillPerSecond);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}
const SIGNAL_MAX_BYTES = 64 * 1024;

io.on("connection", (socket) => {
  const generalBudget = socketBucket(60, 10);
  const signalBudget = socketBucket(600, 60);
  let throttledLogged = false;
  socket.use(([event], next) => {
    const allowed = event === "voice:signal" ? signalBudget() : generalBudget();
    if (allowed) return next();
    if (!throttledLogged) {
      throttledLogged = true;
      console.warn(`[realtime] throttling socket of user ${socket.data.user?.id} (event ${String(event)})`);
    }
  });

  socket.emit("welcome", { message: "Connected to Nexus Forge Gaming realtime gateway" });
  socket.join(`user:${socket.data.user.id}`);

  const presenceUserId: string = socket.data.user.id;
  const activeSockets = (onlineSockets.get(presenceUserId) ?? 0) + 1;
  onlineSockets.set(presenceUserId, activeSockets);
  if (activeSockets === 1) void setPresence(presenceUserId, "ONLINE");

  socket.on("disconnect", () => {
    for (const creatorId of socketWatching.get(socket.id) ?? []) {
      unwatch(creatorId, socket.id);
      void publishViewerCount(creatorId);
    }
    socketWatching.delete(socket.id);
    for (const channelId of leaveAllVoice(presenceUserId, socket.id)) void broadcastVoiceOccupancy(channelId);
    const remaining = (onlineSockets.get(presenceUserId) ?? 1) - 1;
    if (remaining <= 0) {
      onlineSockets.delete(presenceUserId);
      // Grace period so a page refresh does not flicker offline.
      setTimeout(() => {
        if (!onlineSockets.has(presenceUserId)) void setPresence(presenceUserId, "OFFLINE");
      }, 8000);
      // Gone for 10 minutes while marked LIVE: end the stream, so the live list doesn't
      // keep showing people who closed the app without pressing "End stream".
      setTimeout(() => {
        if (!onlineSockets.has(presenceUserId)) void endStaleLive(presenceUserId);
      }, STALE_LIVE_MS).unref();
    } else {
      onlineSockets.set(presenceUserId, remaining);
    }
  });

  socket.on("forge:join", async (forgeId: string) => {
    if (typeof forgeId !== "string" || !forgeId) return;
    const membership = await prisma.forgeMember
      .findUnique({
        where: { userId_forgeId: { userId: socket.data.user.id, forgeId } },
        select: { id: true },
      })
      .catch(() => null);
    if (membership) {
      socket.join(`forge:${forgeId}`);
    }
  });

  socket.on("forge:leave", (forgeId: string) => {
    if (typeof forgeId !== "string" || !forgeId) return;
    socket.leave(`forge:${forgeId}`);
  });

  // Rooms carry live messages, typing and voice signalling, so joining one needs the
  // same access as the REST routes: membership of the channel's forge (or the DM thread).
  socket.on("channel:join", async (channelId: string) => {
    if (await canAccessChannel(socket.data.user.id, channelId)) socket.join(`channel:${channelId}`);
  });

  socket.on("channel:leave", (channelId: string) => {
    socket.leave(`channel:${channelId}`);
  });

  socket.on("voice:join", async (channelId: string) => {
    if (typeof channelId !== "string" || !channelId) return;
    if (!(await canAccessChannel(socket.data.user.id, channelId, { voice: true }))) return;
    // Peer-to-peer voice sends every voice to every listener, so it degrades fast past
    // a handful of people. LiveKit (an SFU) has no such limit.
    const alreadyIn = voiceMembers(channelId).includes(socket.data.user.id);
    if (!LIVEKIT_CONFIGURED && !alreadyIn && voiceMembers(channelId).length >= MESH_VOICE_LIMIT) {
      socket.emit("voice:full", { channelId, limit: MESH_VOICE_LIMIT });
      return;
    }
    // Tell the joiner who is already here so it can open peer connections (built-in WebRTC voice).
    const peers = voiceMembers(channelId).filter((userId) => userId !== socket.data.user.id);
    socket.emit("voice:peers", { channelId, userIds: peers });
    socket.join(`voice:${channelId}`);
    joinVoice(channelId, socket.data.user.id, socket.id);
    // Stage: owners, chat moderators and channel managers go straight on stage.
    const joinedChannel = await prisma.channel.findUnique({ where: { id: channelId }, select: { type: true, forgeId: true } }).catch(() => null);
    if (joinedChannel?.type === "STAGE") {
      stageChannels.add(channelId);
      const member = await loadMemberContext(socket.data.user.id, joinedChannel.forgeId).catch(() => null);
      const moderator = Boolean(member && (member.access.isOwner || hasForgePermission(member.access, "moderateChat") || hasForgePermission(member.access, "manageChannels")));
      stageJoin(channelId, socket.data.user.id, moderator);
    }
    void broadcastVoiceOccupancy(channelId);
    socket.to(`voice:${channelId}`).emit("voice:presence", {
      channelId,
      userId: socket.data.user.id,
      action: "joined",
    });
  });

  // Stage: raise/lower a hand, and moderators bring people up or move them down.
  // Soundboard: play one of the forge's sounds for everyone in your voice channel.
  socket.on("soundboard:play", async (payload: { channelId?: string; soundId?: string }) => {
    try {
      await playSound(payload);
    } catch (error) {
      console.error("[soundboard] play failed", error);
    }
  });
  const playSound = async (payload: { channelId?: string; soundId?: string }) => {
    if (!payload || typeof payload.channelId !== "string" || typeof payload.soundId !== "string") return;
    const userId = socket.data.user.id;
    if (!socket.rooms.has(`voice:${payload.channelId}`)) return;
    const now = Date.now();
    if (now - (soundboardLastPlayed.get(userId) ?? 0) < SOUNDBOARD_COOLDOWN_MS) {
      socket.emit("soundboard:error", { error: "Slow down a little before playing another sound." });
      return;
    }
    const channel = await prisma.channel.findUnique({ where: { id: payload.channelId }, select: { forgeId: true } }).catch(() => null);
    if (!channel) return;
    const sound = await prisma.forgeSound.findFirst({ where: { id: payload.soundId, forgeId: channel.forgeId }, select: { id: true, name: true, emoji: true, soundUrl: true, volume: true } });
    if (!sound) return;
    const member = await loadMemberContext(userId, channel.forgeId);
    if (!member || isTimedOut(member)) return;
    // On a stage, only the people on stage can play sounds.
    if (stageChannels.has(payload.channelId) && !stageSnapshot(payload.channelId).speakers.includes(userId)) {
      socket.emit("soundboard:error", { error: "Only people on stage can play sounds." });
      return;
    }
    soundboardLastPlayed.set(userId, now);
    io.to(`voice:${payload.channelId}`).emit("soundboard:played", { channelId: payload.channelId, userId, ...sound, soundId: sound.id });
  };

  socket.on("stage:raise", (payload: { channelId?: string; raised?: boolean }) => {
    if (!payload || typeof payload.channelId !== "string" || !stageChannels.has(payload.channelId)) return;
    if (!socket.rooms.has(`voice:${payload.channelId}`)) return;
    if (stageRaise(payload.channelId, socket.data.user.id, Boolean(payload.raised))) broadcastStage(payload.channelId);
  });
  socket.on("stage:speaker", (payload: { channelId?: string; userId?: string; speaker?: boolean }) => {
    if (!payload || typeof payload.channelId !== "string" || typeof payload.userId !== "string" || !stageChannels.has(payload.channelId)) return;
    if (!socket.rooms.has(`voice:${payload.channelId}`)) return;
    if (!voiceMembers(payload.channelId).includes(payload.userId)) return;
    if (stageSetSpeaker(payload.channelId, socket.data.user.id, payload.userId, Boolean(payload.speaker))) broadcastStage(payload.channelId);
  });

  socket.on("voice:leave", (channelId: string) => {
    if (typeof channelId !== "string" || !channelId) return;
    socket.leave(`voice:${channelId}`);
    leaveVoice(channelId, socket.data.user.id, socket.id);
    void broadcastVoiceOccupancy(channelId);
    socket.to(`voice:${channelId}`).emit("voice:presence", {
      channelId,
      userId: socket.data.user.id,
      action: "left",
    });
  });

  /** In-app stream viewers: real viewer counts for creators watched inside Nexus Forge. */
  socket.on("stream:watch", async (creatorId: string) => {
    if (typeof creatorId !== "string" || !creatorId) return;
    // Only count viewers for someone who is actually live (this broadcasts to everyone).
    const creator = await prisma.user.findUnique({ where: { id: creatorId }, select: { creatorStatus: true } }).catch(() => null);
    if (creator?.creatorStatus !== "LIVE") return;
    for (const previous of socketWatching.get(socket.id) ?? []) unwatch(previous, socket.id);
    let viewers = streamViewers.get(creatorId);
    if (!viewers) {
      viewers = new Set();
      streamViewers.set(creatorId, viewers);
    }
    viewers.add(socket.id);
    socketWatching.set(socket.id, new Set([creatorId]));
    void publishViewerCount(creatorId);
  });

  socket.on("stream:unwatch", (creatorId: string) => {
    if (typeof creatorId !== "string" || !creatorId) return;
    unwatch(creatorId, socket.id);
    void publishViewerCount(creatorId);
  });

  /** WebRTC signaling relay for the built-in voice mode: offers, answers and ICE candidates between two users in a voice channel. */
  socket.on("voice:signal", (payload: { channelId?: string; to?: string; data?: unknown }) => {
    if (!payload || typeof payload.channelId !== "string" || typeof payload.to !== "string" || !payload.data) return;
    if (JSON.stringify(payload.data).length > SIGNAL_MAX_BYTES) return;
    const channelId = payload.channelId;
    const members = voiceMembers(channelId);
    if (!members.includes(socket.data.user.id) || !members.includes(payload.to)) return;
    // Someone kicked or banned mid-call has been pulled out of the voice room; stop relaying for them.
    if (!socket.rooms.has(`voice:${channelId}`)) return;
    io.to(`user:${payload.to}`).emit("voice:signal", { channelId, from: socket.data.user.id, data: payload.data });
  });

  /** Mute/deafen state, so everyone in the room sees each other's icons. */
  socket.on("voice:state", (payload: { channelId?: string; muted?: boolean; deafened?: boolean; cameraStreamId?: unknown; screenStreamId?: unknown }) => {
    if (!payload || typeof payload.channelId !== "string") return;
    if (!socket.rooms.has(`voice:${payload.channelId}`)) return;
    // Media stream ids (so others can tell camera from screen share); short opaque strings only.
    const streamId = (value: unknown) => (typeof value === "string" && /^[\w{}-]{1,100}$/.test(value) ? value : null);
    socket.to(`voice:${payload.channelId}`).emit("voice:state", {
      channelId: payload.channelId,
      userId: socket.data.user.id,
      muted: Boolean(payload.muted),
      deafened: Boolean(payload.deafened),
      cameraStreamId: streamId(payload.cameraStreamId),
      screenStreamId: streamId(payload.screenStreamId),
    });
  });

  socket.on("dm:join", async (threadId: string) => {
    if (typeof threadId !== "string" || !threadId) return;
    const participant = await prisma.directMessageParticipant
      .findUnique({ where: { threadId_userId: { threadId, userId: socket.data.user.id } }, select: { id: true } })
      .catch(() => null);
    if (participant) socket.join(`dm:${threadId}`);
  });

  socket.on("dm:leave", (threadId: string) => {
    socket.leave(`dm:${threadId}`);
  });

  socket.on("typing:start", (channelId: string) => {
    if (!socket.rooms.has(`channel:${channelId}`)) return;
    socket.to(`channel:${channelId}`).emit("typing:start", {
      channelId,
      userId: socket.data.user.id,
    });
  });

  socket.on("typing:stop", (channelId: string) => {
    if (!socket.rooms.has(`channel:${channelId}`)) return;
    socket.to(`channel:${channelId}`).emit("typing:stop", {
      channelId,
      userId: socket.data.user.id,
    });
  });

  socket.on("dm:typing:start", async (threadId: string) => {
    if (!socket.rooms.has(`dm:${threadId}`)) return;
    // The handshake only carries the user id; look the name up once per socket.
    if (!socket.data.user.username) {
      const me = await prisma.user.findUnique({ where: { id: socket.data.user.id }, select: { username: true } }).catch(() => null);
      socket.data.user.username = me?.username;
    }
    socket.to(`dm:${threadId}`).emit("dm:typing:start", {
      threadId,
      userId: socket.data.user.id,
      username: socket.data.user.username,
    });
  });

  socket.on("dm:typing:stop", (threadId: string) => {
    if (!socket.rooms.has(`dm:${threadId}`)) return;
    socket.to(`dm:${threadId}`).emit("dm:typing:stop", {
      threadId,
      userId: socket.data.user.id,
    });
  });
});

setIo(io);
// Startup tasks retry on their own if the database isn't reachable yet.
void runStartupTask("cosmetics catalog", ensureCosmeticCatalog);
void runStartupTask("legal policies", ensureLegalPolicies);
void runStartupTask("active suspensions", loadActiveSuspensions, { attempts: 30 });
const stopEventReminders = startEventReminders();
const deletionSweeper = startDeletionSweeper();
startCleanup();
startStoreBillingSweep();
startDailyPulse();
void runStartupTask("achievements catalog", ensureAchievementCatalog);

httpServer.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Nexus Forge Gaming API failed to start: port ${env.PORT} is already in use. Stop the existing process or run cleanup before restarting.`,
    );
    process.exit(1);
    return;
  }

  if (error.code === "EACCES") {
    console.error(`Nexus Forge Gaming API failed to start: insufficient permissions to bind port ${env.PORT}.`);
    process.exit(1);
    return;
  }

  console.error("Nexus Forge Gaming API failed to start due to an unexpected server error.", error);
  process.exit(1);
});

httpServer.listen(env.PORT, () => {
  console.log(`Nexus Forge Gaming API running on http://localhost:${env.PORT}`);
  
  // Engage Industrial Engines
  JackpotEngine.start();
  void warmUpEmailDelivery();

  void startDiscordBot().catch((error) => {
    console.error("[discord] Failed to start bot:", error);
    const message = error instanceof Error ? error.message : String(error);
    void reportDiscordAlert(`Bot startup failure: ${message}`);
  });
});

/** Longest a shutdown may take before the process exits anyway. */
const SHUTDOWN_TIMEOUT_MS = 10_000;
/** How long requests already being answered get to finish before their connections are closed. */
const HTTP_DRAIN_MS = 5_000;

// Order matters: stop taking requests and close live connections while the database is still there (socket
// disconnects update voice and presence), then the background jobs, then the database last.
const shutdown = createShutdown(
  [
    {
      name: "HTTP and realtime",
      run: async () => {
        httpServer.close(); // no new connections from here on
        const forceClose = setTimeout(() => httpServer.closeAllConnections(), HTTP_DRAIN_MS);
        try {
          // Disconnects every socket, then waits until the HTTP server has no connections left.
          await io.close();
        } finally {
          clearTimeout(forceClose);
        }
      },
    },
    {
      name: "background jobs",
      run: () => {
        JackpotEngine.stop();
        stopEventReminders();
        clearInterval(deletionSweeper);
        stopDailyPulse();
      },
    },
    { name: "Discord bot", run: () => stopDiscordBot() },
    { name: "database", run: () => prisma.$disconnect() },
  ],
  { timeoutMs: SHUTDOWN_TIMEOUT_MS },
);

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

// pm2 can't send signals to a process on Windows; with shutdown_with_message set it sends this message instead.
process.on("message", (message) => {
  if (message === "shutdown") void shutdown("shutdown message");
});

// A forgotten .catch() somewhere shouldn't take the whole server (and everyone's calls)
// down; log it so it can be fixed. Uncaught exceptions still exit and pm2 restarts us,
// because the process may be in a broken state after one.
process.on("unhandledRejection", (reason) => {
  console.error("[process] unhandled promise rejection:", reason);
  const error = reason instanceof Error ? reason : new Error(String(reason));
  void recordError({ source: "server", message: `Unhandled rejection: ${error.message}`, stack: error.stack });
});
