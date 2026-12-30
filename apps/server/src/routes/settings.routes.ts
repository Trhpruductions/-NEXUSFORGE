import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { hashPassword, comparePassword } from "../lib/password.js";
import { requireAuth } from "../middleware/auth.js";
import { requireCsrf } from "../middleware/csrf.js";
import { issueCode, maskEmail, verifyCode } from "../lib/verification.js";
import { PASSWORD_REQUIRED, confirmCurrentPassword, sendSecurityAlert } from "../lib/reauth.js";
import { grantWelcomeBonus, WELCOME_BONUS } from "../lib/rewards.js";
import { sha256 } from "../lib/jwt.js";
import { HHMM, isValidTimeZone } from "../lib/quiet-hours.js";
import { emailOptInSchema } from "../lib/email-policy.js";
import { REFRESH_COOKIE_NAME } from "./auth.routes.js";
import { disconnectSessionSockets, disconnectUserSockets } from "../lib/realtime.js";

const REFRESH_COOKIE = REFRESH_COOKIE_NAME;

/**
 * Which sign-in rows to leave alone when signing out "every other device": this device's whole session when the
 * token names it (that survives two tabs rotating the cookie at once), otherwise the row behind this request's cookie.
 */
function otherDevicesWhere(req: { user?: { sid?: string }; cookies?: Record<string, unknown> }) {
  const sid = req.user?.sid;
  if (sid) return { OR: [{ sessionId: null }, { sessionId: { not: sid } }] };
  const cookie = req.cookies?.[REFRESH_COOKIE];
  return typeof cookie === "string" && cookie ? { NOT: { tokenHash: sha256(cookie) } } : {};
}

type SessionRow = {
  id: string; tokenHash: string; createdAt: Date; expiresAt: Date;
  signedInAt: Date | null; lastUsedAt: Date | null; deviceLabel: string | null; ipPrefix: string | null;
};

/**
 * Active sessions for the settings page. "Current" is decided by the refresh cookie the
 * request carries, not by recency: the newest session is often another device.
 */
function describeSessions(rows: SessionRow[], refreshCookie: string | undefined) {
  const currentHash = refreshCookie ? sha256(refreshCookie) : null;
  return rows
    .map((row) => ({
      id: row.id,
      current: row.tokenHash === currentHash,
      deviceLabel: row.deviceLabel ?? "Unknown device",
      ipPrefix: row.ipPrefix,
      // Rows issued before sessions were tracked only know when they were last rotated.
      signedInAt: row.signedInAt ?? row.createdAt,
      lastUsedAt: row.lastUsedAt ?? row.createdAt,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
    }))
    .sort((a, b) => Number(b.current) - Number(a.current) || b.lastUsedAt.getTime() - a.lastUsedAt.getTime());
}

/** Account, privacy, and linked-account settings for the signed-in user. */
export const settingsRouter = Router();

settingsRouter.use(requireAuth);
settingsRouter.use(requireCsrf);

export const privacySchema = z.object({
  showOnlineStatus: z.boolean().default(true),
  allowFriendRequests: z.boolean().default(true),
  allowDmsFromFriends: z.boolean().default(true),
  allowDmsFromMembers: z.boolean().default(true),
  showActivity: z.boolean().default(true),
  showJoinedServers: z.boolean().default(false),
  contentFilter: z.enum(["off", "friends", "everyone"]).default("everyone"),
});

export type PrivacySettings = z.infer<typeof privacySchema>;

export const HOME_WIDGET_IDS = ["hero", "stats", "event", "activity", "creators", "live", "actions", "posts", "jackpot"] as const;

// Appearance & Sounds. The web app holds the matching theme definitions (apps/web/src/lib/appearance/themes.ts).
export const THEME_IDS = ["forge-dark", "midnight-neon", "cyber-grid", "ember-forge", "frost", "aurora", "minimal-dark", "high-contrast"] as const;
export const LOADING_STYLES = ["forge", "pulse", "minimal"] as const;
export const SOUND_PACKS = ["forge", "soft"] as const;

export const preferencesSchema = z.object({
  notifications: z
    .object({
      mentions: z.boolean().default(true),
      directMessages: z.boolean().default(true),
      friendRequests: z.boolean().default(true),
      eventReminders: z.boolean().default(true),
      liveAlerts: z.boolean().default(true),
      system: z.boolean().default(true),
      sounds: z.boolean().default(true),
      push: z.boolean().default(true),
      quietHours: z
        .object({
          enabled: z.boolean().default(false),
          start: z.string().regex(HHMM).default("22:00"),
          end: z.string().regex(HHMM).default("08:00"),
          timeZone: z.string().refine(isValidTimeZone, "Unknown time zone").default("UTC"),
        })
        .prefault({}),
    })
    .prefault({}),
  appearance: z
    .object({
      accent: z.enum(["gold", "ember", "ice", "violet"]).default("gold"),
      density: z.enum(["cozy", "compact"]).default("cozy"),
      fontScale: z.enum(["small", "default", "large"]).default("default"),
      reduceMotion: z.boolean().default(false),
      showAvatarsInChat: z.boolean().default(true),
      theme: z.enum(THEME_IDS).default("forge-dark"),
      // "full" plays every animation, "subtle" stops the looping decorative ones, "off" stops all of them.
      animation: z.enum(["full", "subtle", "off"]).default("full"),
      decorativeEffects: z.boolean().default(true),
      noFlashing: z.boolean().default(false),
      seasonal: z.boolean().default(true),
      loadingStyle: z.enum(LOADING_STYLES).default("forge"),
      easterEggs: z.boolean().default(true),
    })
    .prefault({}),
  // Sound effects. Message and notification sounds stay under notifications.sounds.
  sounds: z
    .object({
      enabled: z.boolean().default(true),
      volume: z.number().int().min(0).max(100).default(70),
      pack: z.enum(SOUND_PACKS).default("forge"),
      voice: z.boolean().default(true),
      screenShare: z.boolean().default(true),
      // Clicks and confirmations are off until the person turns them on.
      ui: z.boolean().default(false),
      seasonal: z.boolean().default(true),
      easterEggs: z.boolean().default(true),
    })
    .prefault({}),
  voice: z
    .object({
      inputDeviceId: z.string().max(200).nullable().default(null),
      outputDeviceId: z.string().max(200).nullable().default(null),
      inputMode: z.enum(["voice", "ptt"]).default("voice"),
      inputVolume: z.number().int().min(0).max(100).default(100),
      outputVolume: z.number().int().min(0).max(100).default(100),
      noiseSuppression: z.boolean().default(true),
      echoCancellation: z.boolean().default(true),
      cameraDeviceId: z.string().max(200).nullable().default(null),
    })
    .prefault({}),
  // Optional email (product announcements, release notes, promotions). Every flag is OFF until the
  // person opts in. Essential mail (codes, security notices) is not controlled here.
  email: emailOptInSchema.prefault({}),
  // Home dashboard layout: widget order (within each column) and visibility. An empty
  // list means "default layout"; the client appends any widget missing from it.
  home: z
    .object({
      widgets: z
        .array(z.object({ id: z.enum(HOME_WIDGET_IDS), visible: z.boolean() }))
        .max(HOME_WIDGET_IDS.length)
        .refine((list) => new Set(list.map((w) => w.id)).size === list.length, "Duplicate widget")
        .default([]),
    })
    .prefault({}),
});

export type Preferences = z.infer<typeof preferencesSchema>;

export function parsePreferences(raw: unknown): Preferences {
  const parsed = preferencesSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : preferencesSchema.parse({});
}

const accountSchema = z
  .object({
    displayName: z.string().trim().max(40).nullable().optional(),
    email: z.string().email().optional(),
    bio: z.string().trim().max(512).nullable().optional(),
    clanTag: z.string().trim().max(12).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "No changes supplied." });

const passwordSchema = z.object({
  currentPassword: z.string().min(8).max(72),
  newPassword: z.string().min(8).max(72),
  code: z.string().trim().regex(/^\d{6}$/).optional(),
});

/** For accounts with two-factor on, password and email changes need a fresh code from a verified channel. */
async function requireSensitiveCode(userId: string, code: string | undefined): Promise<{ ok: true } | { ok: false; error: string; needsCode: boolean }> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { twoFactorEnabled: true } });
  if (!user?.twoFactorEnabled) return { ok: true };
  if (!code) return { ok: false, error: "Enter the confirmation code we sent you", needsCode: true };
  const check = await verifyCode({ userId, purpose: "SENSITIVE_CHANGE", code });
  return check.ok ? { ok: true } : { ok: false, error: check.error, needsCode: true };
}

const linkedAccountsSchema = z.object({
  discord: z.string().trim().max(80).nullable().optional(),
  x: z.string().trim().max(80).nullable().optional(),
  instagram: z.string().trim().max(80).nullable().optional(),
  kick: z.string().trim().max(80).nullable().optional(),
  youtube: z.string().trim().max(120).nullable().optional(),
  twitch: z.string().trim().max(80).nullable().optional(),
});

settingsRouter.get("/", async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      username: true,
      displayName: true,
      email: true,
      emailVerified: true,
      bio: true,
      clanTag: true,
      avatar: true,
      banner: true,
      appRole: true,
      premiumTier: true,
      twoFactorEnabled: true,
      socialLinks: true,
      privacySettings: true,
      preferences: true,
      createdAt: true,
      refreshTokens: {
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true, tokenHash: true, createdAt: true, expiresAt: true, signedInAt: true, lastUsedAt: true, deviceLabel: true, ipPrefix: true },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
    },
  });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const privacy = privacySchema.safeParse(user.privacySettings ?? {});
  res.json({
    account: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      emailVerified: user.emailVerified,
      bio: user.bio,
      clanTag: user.clanTag,
      avatar: user.avatar,
      banner: user.banner,
      appRole: user.appRole,
      premiumTier: user.premiumTier,
      createdAt: user.createdAt,
    },
    privacy: privacy.success ? privacy.data : privacySchema.parse({}),
    preferences: parsePreferences(user.preferences),
    linkedAccounts: (user.socialLinks as Record<string, string | null> | null) ?? {},
    sessions: describeSessions(user.refreshTokens, req.cookies?.[REFRESH_COOKIE] as string | undefined),
    twoFactor: { enabled: user.twoFactorEnabled, available: true },
  });
});

/** Sends a SENSITIVE_CHANGE code to every verified channel. */
settingsRouter.post("/sensitive-challenge", async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { id: true, email: true, emailVerified: true, phoneNumber: true, phoneVerified: true } });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const sends = await Promise.all([
    user.emailVerified ? issueCode({ userId: user.id, channel: "EMAIL", purpose: "SENSITIVE_CHANGE", target: user.email }) : null,
    user.phoneVerified && user.phoneNumber ? issueCode({ userId: user.id, channel: "SMS", purpose: "SENSITIVE_CHANGE", target: user.phoneNumber }) : null,
  ]);
  const delivered = sends.filter((entry) => entry?.ok);
  if (!delivered.length) {
    const failed = sends.find((entry) => entry && !entry.ok);
    res.status(failed?.retryAfterSeconds ? 429 : 400).json({ error: failed?.error ?? "Verify your email or phone first" });
    return;
  }
  res.json({ ok: true, devCode: delivered.find((entry) => entry?.devCode)?.devCode });
});

settingsRouter.patch("/account", async (req, res) => {
  const parsed = accountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }
  const previous = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { email: true, username: true } });
  const emailChanging = Boolean(parsed.data.email && previous && parsed.data.email.toLowerCase() !== previous.email);
  if (emailChanging) {
    if (!(await confirmCurrentPassword(req.user!.id, req.body?.password))) {
      res.status(403).json(PASSWORD_REQUIRED);
      return;
    }
    const gate = await requireSensitiveCode(req.user!.id, typeof req.body?.code === "string" ? req.body.code : undefined);
    if (!gate.ok) {
      res.status(403).json({ error: gate.error, needsCode: gate.needsCode });
      return;
    }
    const taken = await prisma.user.findFirst({ where: { email: parsed.data.email!.toLowerCase(), id: { not: req.user!.id } }, select: { id: true } });
    if (taken) {
      res.status(409).json({ error: "That email is already in use" });
      return;
    }
  }
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      displayName: parsed.data.displayName === undefined ? undefined : parsed.data.displayName || null,
      email: emailChanging ? parsed.data.email!.toLowerCase() : undefined,
      emailVerified: emailChanging ? false : undefined,
      // A reset link already emailed to the old address stops working.
      ...(emailChanging ? { resetToken: null, resetTokenExpires: null } : {}),
      bio: parsed.data.bio === undefined ? undefined : parsed.data.bio || null,
      clanTag: parsed.data.clanTag === undefined ? undefined : parsed.data.clanTag || null,
    },
    select: { id: true, username: true, displayName: true, email: true, emailVerified: true, bio: true, clanTag: true },
  });
  if (emailChanging && previous) {
    sendSecurityAlert(previous.email, previous.username, `Your account email was changed from this address to ${maskEmail(user.email)}.`);
  }
  res.json({ account: user });
});

settingsRouter.put("/privacy", async (req, res) => {
  const parsed = privacySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }
  await prisma.user.update({ where: { id: req.user!.id }, data: { privacySettings: parsed.data } });
  res.json({ privacy: parsed.data });
});

/** Marks the welcome wizard as finished so the shell stops redirecting to it. */
settingsRouter.post("/onboarded", async (req, res) => {
  const first = await prisma.user.updateMany({ where: { id: req.user!.id, onboardedAt: null }, data: { onboardedAt: new Date() } });
  if (first.count) await grantWelcomeBonus(req.user!.id).catch(() => undefined);
  res.json({ ok: true, welcomeBonus: first.count ? Number(WELCOME_BONUS) : 0 });
});

settingsRouter.put("/preferences", async (req, res) => {
  const current = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { preferences: true } });
  const base = parsePreferences(current?.preferences);
  const incoming = (req.body ?? {}) as Partial<Record<keyof Preferences, Record<string, unknown>>>;
  const merged = {
    notifications: { ...base.notifications, ...(incoming.notifications ?? {}) },
    appearance: { ...base.appearance, ...(incoming.appearance ?? {}) },
    sounds: { ...base.sounds, ...(incoming.sounds ?? {}) },
    voice: { ...base.voice, ...(incoming.voice ?? {}) },
    home: { ...base.home, ...(incoming.home ?? {}) },
    email: { ...base.email, ...(incoming.email ?? {}) },
  };
  const parsed = preferencesSchema.safeParse(merged);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }
  await prisma.user.update({ where: { id: req.user!.id }, data: { preferences: parsed.data } });
  res.json({ preferences: parsed.data });
});

settingsRouter.put("/linked-accounts", async (req, res) => {
  const parsed = linkedAccountsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }
  const current = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { socialLinks: true } });
  const merged: Record<string, string | null> = { ...((current?.socialLinks as Record<string, string | null> | null) ?? {}) };
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value === undefined) continue;
    if (value) merged[key] = value.replace(/^@/, "");
    else delete merged[key];
  }
  await prisma.user.update({ where: { id: req.user!.id }, data: { socialLinks: merged } });
  res.json({ linkedAccounts: merged });
});

settingsRouter.post("/password", async (req, res) => {
  const parsed = passwordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { password: true } });
  if (!user || !(await comparePassword(parsed.data.currentPassword, user.password))) {
    res.status(403).json({ error: "Current password is incorrect" });
    return;
  }
  if (parsed.data.currentPassword === parsed.data.newPassword) {
    res.status(400).json({ error: "Choose a different password" });
    return;
  }
  const gate = await requireSensitiveCode(req.user!.id, parsed.data.code);
  if (!gate.ok) {
    res.status(403).json({ error: gate.error, needsCode: gate.needsCode });
    return;
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: req.user!.id }, data: { password: await hashPassword(parsed.data.newPassword) } }),
    // Sign out every other device. This one keeps its sign-in (it used to be revoked too, so it was signed out at
    // its next token refresh despite the message below).
    prisma.refreshToken.updateMany({
      where: { userId: req.user!.id, revokedAt: null, ...otherDevicesWhere(req) },
      data: { revokedAt: new Date() },
    }),
  ]);
  // The other devices' sockets close now; this one stays connected.
  void disconnectUserSockets(req.user!.id, { reason: "password_changed", exceptAccessJti: req.user!.jti, exceptSessionId: req.user!.sid }).catch((error) =>
    console.error("[SETTINGS] socket revocation failed", error),
  );
  res.json({ ok: true, message: "Password updated. Other sessions were signed out." });
});

/** Signs out every session except the one making the request. */
settingsRouter.delete("/sessions", async (req, res) => {
  const result = await prisma.refreshToken.updateMany({
    where: { userId: req.user!.id, revokedAt: null, ...otherDevicesWhere(req) },
    data: { revokedAt: new Date() },
  });
  // Every other device's sockets close; the device that asked stays connected.
  void disconnectUserSockets(req.user!.id, { reason: "signed_out_everywhere", exceptAccessJti: req.user!.jti, exceptSessionId: req.user!.sid }).catch((error) =>
    console.error("[SETTINGS] socket revocation failed", error),
  );
  res.json({ ok: true, signedOut: result.count });
});

/** Signs out one device from the session list, and closes that device's live connection. */
settingsRouter.delete("/sessions/:id", async (req, res) => {
  const row = await prisma.refreshToken.findFirst({
    where: { id: req.params.id, userId: req.user!.id, revokedAt: null },
    select: { id: true, sessionId: true },
  });
  if (!row) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  await prisma.refreshToken.updateMany({
    where: { userId: req.user!.id, revokedAt: null, OR: [{ id: row.id }, ...(row.sessionId ? [{ sessionId: row.sessionId }] : [])] },
    data: { revokedAt: new Date() },
  });
  if (row.sessionId) {
    void disconnectSessionSockets(req.user!.id, row.sessionId, "session_ended").catch((error) => console.error("[SETTINGS] socket revocation failed", error));
  }
  res.json({ ok: true });
});
