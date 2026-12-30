import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { checkPasswordOrDummy, hashPassword } from "../lib/password.js";
import { APPEAL_REPLY, submitVacAppeal } from "../lib/vac-bans.js";
import { VAC_APPEAL_MAX, VAC_APPEAL_MIN } from "../lib/account-suspension.js";
import { randomToken, sha256, signAccessToken } from "../lib/jwt.js";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import { billingEnforced, hasActiveFeatureEntitlement } from "../middleware/entitlements.js";
import { csrfCookieName } from "../middleware/csrf.js";
import { anonymizeIP } from "../lib/ip-security.js";
import { deliveryStatus, duplicateWaitSeconds, sendEmail, sendTemplateEmail } from "../lib/delivery.js";
import { emailContextFromEnv, renderEmail } from "../lib/email-templates.js";
import { dispatchPushNotification, pushConfigured } from "../lib/push.js";
import { limitsForUser, messageLengthProblem } from "../lib/user-limits.js";
import { upgradeRequired } from "../lib/plans.js";
import { AuditOperation, AuditStatus, type Prisma } from "@prisma/client";
import { getAuditLogger } from "../utils/audit-logger.js";
import jwt from "jsonwebtoken";
import { issueCode, verifyCode, maskEmail, maskPhone, normalizePhone } from "../lib/verification.js";
import { checkSecondFactor } from "../lib/second-factor.js";
import { currentRequiredPolicies, recordAcceptances } from "../lib/legal-policies.js";
import { missingSignupAcceptances } from "../lib/legal-rules.js";
import { isAdult as isAdultBirthdate } from "../lib/age-verification.js";
import { alertIfNewDevice, deviceContext, type DeviceContext } from "../lib/sessions.js";
import { currentSuspension, suspendedResponse } from "../lib/account-suspension.js";
import { disconnectSessionSockets, disconnectUserSockets } from "../lib/realtime.js";
import { USERNAME_CHANGE_COOLDOWN_MS, usernameProblem, usernameTaken } from "../lib/usernames.js";
import { ownedProfileImageKey } from "../lib/storage.js";

const registerSchema = z.object({
  username: z.string().min(3).max(32),
  email: z.string().email(),
  password: z.string().min(8).max(72),
  birthdate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date format",
  }),
  /** Exact published versions of the required policies the person ticked to accept. */
  acceptedPolicyVersionIds: z.array(z.string().uuid()).max(20).optional(),
});

const loginSchema = z.object({
  /** An email address or a verified phone number. */
  email: z.string().trim().min(3).max(254),
  password: z.string().min(8).max(72),
});

const forgotSchema = z.union([
  z.object({ email: z.string().email() }),
  z.object({ phone: z.string().min(7).max(32) }),
]);

const phoneResetSchema = z.object({
  phone: z.string().min(7).max(32),
  code: z.string().regex(/^\d{6}$/),
  newPassword: z.string().min(8).max(72),
});

/** Who is signing in: by email, or by a phone number they've verified (an unverified number never works). */
async function findLoginUser(identifier: string) {
  if (identifier.includes("@")) return prisma.user.findUnique({ where: { email: identifier.toLowerCase() } });
  const phone = normalizePhone(identifier);
  if (!phone) return null;
  return prisma.user.findFirst({ where: { phoneNumber: phone, phoneVerified: true } });
}

/** Which ways of reaching people work right now, so the app only offers those. */
function deliveryAvailable() {
  const status = deliveryStatus();
  return { email: status.email !== "unconfigured", sms: status.sms !== "unconfigured" };
}

const resetSchema = z.object({
  token: z.string().min(20),
  newPassword: z.string().min(8).max(72),
});

const updateMeSchema = z.object({
  username: z.string().min(3).max(32).optional(),
  avatar: z.string().url().nullable().optional(),
  banner: z.string().url().nullable().optional(),
  bio: z.string().max(512).nullable().optional(),
  clanTag: z.string().max(12).nullable().optional(),
  status: z.enum(["ONLINE", "IDLE", "DND", "OFFLINE"]).optional(),
  currentActivity: z.string().max(120).nullable().optional(),
  activityDetails: z.string().max(240).nullable().optional(),
});

const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  p256dh: z.string().min(1),
  auth: z.string().min(1),
  deviceName: z.string().max(80).optional(),
  platform: z.string().max(40).optional(),
});

const activateCorePlusSchema = z.object({
  tier: z.enum(["CORE", "PLUS", "ELITE", "INFINITE"]).optional(),
});

export const REFRESH_COOKIE_NAME = "nf_refresh";
/** Two tabs refreshing at the same moment both present the same token; that is not theft. */
const REFRESH_REUSE_GRACE_MS = 30_000;

export const authRouter = Router();

const privilegedRoles = new Set(["ADMIN", "EXEC", "OWNER"]);

function hasAdminAccess(role: string | null | undefined, isAdmin: boolean): boolean {
  return isAdmin || (role ? privilegedRoles.has(role) : false);
}

/**
 * Whether an account keeps the profile banner and animated avatar whatever its plan allows.
 * This is the lifetime membership staff grant (User.lifetimeMember), recorded on the account.
 * It replaces one tester's username that was written into the code: a rename, or someone else
 * registering that name after the account was gone, would have moved the perk with the name.
 */
export function keepsProfilePerksWithoutPlan(user: { lifetimeMember: boolean } | null | undefined): boolean {
  return Boolean(user?.lifetimeMember);
}

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    path: "/",
  };
}

function csrfCookieOptions() {
  return {
    httpOnly: false,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    path: "/",
  };
}

type SessionCarry = { sessionId: string; signedInAt: Date; deviceLabel: string | null; userAgent: string | null };

/**
 * Issues an access token and a refresh token. Without `carry` this starts a new session
 * (sign-in); with it, the new refresh token continues an existing session (rotation).
 * `db` lets rotation write the new token in the same transaction that retires the old one.
 */
async function issueTokens(
  user: { id: string; username: string; email: string; appRole?: "USER" | "MODERATOR" | "ADMIN" | "EXEC" | "OWNER" },
  ctx: DeviceContext,
  carry?: SessionCarry,
  db: Prisma.TransactionClient = prisma,
) {
  const sessionId = carry?.sessionId ?? randomUUID();
  const accessToken = signAccessToken({
    sub: user.id,
    username: user.username,
    email: user.email,
    appRole: user.appRole,
    jti: randomToken(16), // Entropy for the access token id
    sid: sessionId,
  });

  const refreshToken = randomToken();
  const tokenHash = sha256(refreshToken);

  const now = new Date();
  await db.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000),
      sessionId,
      signedInAt: carry?.signedInAt ?? now,
      lastUsedAt: now,
      // A session keeps the device it signed in on; the network can change.
      deviceLabel: carry?.deviceLabel ?? ctx.deviceLabel,
      userAgent: carry?.userAgent ?? ctx.userAgent,
      ipPrefix: ctx.ipPrefix,
    },
  });

  return { accessToken, refreshToken, sessionId };
}

async function logSessionRevocation(input: {
  sessionId: string;
  userId: string;
  reason: string;
  req: any;
  metadata?: Record<string, unknown>;
}) {
  try {
    const auditLogger = getAuditLogger();
    await auditLogger.log({
      operation: AuditOperation.DELETE,
      resourceType: "Session",
      resourceId: input.sessionId,
      actorId: input.userId,
      status: AuditStatus.SUCCESS,
      ipAddress: anonymizeIP(input.req.ip || "unknown"),
      userAgent: input.req.get?.("user-agent") || undefined,
      endpoint: input.req.originalUrl || input.req.url,
      method: input.req.method,
      metadata: {
        reason: input.reason,
        sessionRevokedAt: new Date().toISOString(),
        ...input.metadata,
      },
    });
  } catch (error) {
    console.error("Failed to log session revocation:", error);
  }
}

authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const username = parsed.data.username.trim();
  const nameProblem = usernameProblem(username);
  if (nameProblem) {
    res.status(400).json({ error: nameProblem });
    return;
  }

  // Age Verification Logic
  const birthDate = new Date(parsed.data.birthdate);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }

  if (age < 18) {
    res.status(403).json({ error: "Access denied. You must be at least 18 years old to create an account." });
    return;
  }

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { username: { equals: username, mode: "insensitive" } }],
    },
  });

  if (existing) {
    res.status(409).json({ error: "Email or username already in use" });
    return;
  }

  // Every published policy that's required at sign-up must have been explicitly accepted,
  // by its exact current version (a stale page can't accept an outdated version).
  const requiredPolicies = await currentRequiredPolicies();
  const missingPolicies = missingSignupAcceptances(requiredPolicies, parsed.data.acceptedPolicyVersionIds ?? []);
  if (missingPolicies.length) {
    res.status(400).json({ error: "Please read and accept the Terms of Service and Privacy Policy to continue.", missingPolicies, required: requiredPolicies });
    return;
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const emailVerifyToken = randomToken(24);

  const user = await prisma.user.create({
    data: {
      username,
      email,
      password: passwordHash,
      birthdate: birthDate,
      ageVerified: true,
      ageVerificationLevel: "ATTESTED",
      ageVerifiedAt: new Date(),
      corePlusBoostLevel: 3,
      emailVerifyToken: sha256(emailVerifyToken),
      emailVerifyExpires: new Date(Date.now() + 1000 * 60 * 60 * 24),
    },
    select: {
      id: true,
      username: true,
      email: true,
      premium: true,
      premiumTier: true,
      corePlusActivatedAt: true,
      corePlusBoostLevel: true,
      corePlusStreakDays: true,
      appRole: true,
      createdAt: true,
      emailVerified: true,
      isAdmin: true,
      ageVerified: true,
    },
  });

  if (requiredPolicies.length) {
    await recordAcceptances(user.id, requiredPolicies.map((policy) => policy.versionId), "SIGNUP");
  }

  const emailCode = await issueCode({ userId: user.id, channel: "EMAIL", purpose: "VERIFY_EMAIL", target: user.email });
  const tokens = await issueTokens(user, deviceContext(req));
  const csrfToken = randomToken(16);
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, refreshCookieOptions());
  res.cookie(csrfCookieName(), csrfToken, csrfCookieOptions());

  res.status(201).json({
    accessToken: tokens.accessToken,
    csrfToken,
    user: {
      ...user,
      isAdmin: hasAdminAccess(user.appRole, user.isAdmin),
    },
    verification: {
      message: emailCode.ok ? "We sent a 6-digit code to your email" : "Email verification is pending",
      sentTo: maskEmail(user.email),
      delivered: emailCode.ok,
      devCode: emailCode.devCode,
    },
  });
});

const vacAppealSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
  note: z.string().trim().min(VAC_APPEAL_MIN).max(VAC_APPEAL_MAX),
});

/**
 * A banned person appeals without signing in: email, password and a note. The reply never says whether the account
 * exists or is banned, so it can't be used to check who is banned.
 */
authRouter.post("/vac-appeal", async (req, res) => {
  const parsed = vacAppealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: `Give your email, password and an appeal of ${VAC_APPEAL_MIN} to ${VAC_APPEAL_MAX} characters.` });
    return;
  }
  // Answer first, then check. Waiting for the check let the response time show whether the email
  // has an account (the password is only hashed when it does).
  res.json({ ok: true, message: APPEAL_REPLY });
  void submitVacAppeal(parsed.data).catch((error) => console.error("[AUTH] VAC appeal failed", error));
});

authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  const user = await findLoginUser(parsed.data.email);

  // An unknown email or phone still pays for a password check (against a dummy hash), so the
  // response time doesn't reveal which ones have accounts. Same answer either way.
  const validPassword = await checkPasswordOrDummy(parsed.data.password, user?.password);
  if (!user || !validPassword) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  if (user.birthdate && !isAdultBirthdate(user.birthdate)) {
    res.status(403).json({ error: "This account is registered to someone under 18 and cannot sign in.", underage: true });
    return;
  }

  const suspension = await currentSuspension(user.id);
  if (suspension) {
    res.status(403).json(suspendedResponse(suspension));
    return;
  }

  if (user.totpEnabledAt) {
    const token = jwt.sign({ sub: user.id, purpose: "2fa", method: "totp" }, env.JWT_ACCESS_SECRET, { expiresIn: "10m" });
    res.json({ requiresTwoFactor: true, challengeToken: token, method: "totp", channels: ["Authenticator app"] });
    return;
  }

  if (user.twoFactorEnabled) {
    const challenge = await startTwoFactorChallenge(user);
    if (!challenge.ok) {
      res.status(503).json({ error: challenge.error ?? "Could not send your sign-in code. Try again shortly." });
      return;
    }
    res.json({ requiresTwoFactor: true, challengeToken: challenge.token, channels: challenge.channels, devCode: challenge.devCode });
    return;
  }

  const ctx = deviceContext(req);
  const tokens = await issueTokens(user, ctx);
  void alertIfNewDevice(user, ctx, tokens.sessionId).catch((error) => console.error("[AUTH] new-device alert failed", error));
  const csrfToken = randomToken(16);

  // Auditing: Log anonymized IP (Unreversible protection)
  const secureIP = anonymizeIP(req.ip || "unknown");
  console.log(`[AUTH] User ${user.id} logged in. Secure-IP: ${secureIP}`);

  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, refreshCookieOptions());
  res.cookie(csrfCookieName(), csrfToken, csrfCookieOptions());

  res.json({
    accessToken: tokens.accessToken,
    csrfToken,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      banner: user.banner,
      bio: user.bio,
      status: user.status,
      premium: user.premium,
      premiumTier: user.premiumTier,
      corePlusActivatedAt: user.corePlusActivatedAt,
      corePlusBoostLevel: user.corePlusBoostLevel,
      corePlusStreakDays: user.corePlusStreakDays,
      appRole: user.appRole,
      createdAt: user.createdAt,
      emailVerified: user.emailVerified,
      deletionScheduledFor: user.deletionScheduledFor,
      isAdmin: hasAdminAccess(user.appRole, user.isAdmin),
    },
  })
});

type TwoFactorUser = { id: string; email: string; phoneNumber: string | null; twoFactorChannels: string[] };

async function startTwoFactorChallenge(user: TwoFactorUser) {
  const channels = user.twoFactorChannels.length ? user.twoFactorChannels : ["EMAIL"];
  const sends = await Promise.all(
    channels.map((channel) =>
      channel === "SMS" && user.phoneNumber
        ? issueCode({ userId: user.id, channel: "SMS", purpose: "LOGIN", target: user.phoneNumber })
        : issueCode({ userId: user.id, channel: "EMAIL", purpose: "LOGIN", target: user.email }),
    ),
  );
  const delivered = sends.filter((entry) => entry.ok);
  if (!delivered.length) {
    return { ok: false as const, error: sends[0]?.error };
  }
  const token = jwt.sign({ sub: user.id, purpose: "2fa" }, env.JWT_ACCESS_SECRET, { expiresIn: "10m" });
  return {
    ok: true as const,
    token,
    channels: channels.map((channel) => (channel === "SMS" && user.phoneNumber ? `SMS to ${maskPhone(user.phoneNumber)}` : `Email to ${maskEmail(user.email)}`)),
    devCode: delivered.find((entry) => entry.devCode)?.devCode,
  };
}

function readChallenge(token: unknown): string | null {
  if (typeof token !== "string") return null;
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { sub?: string; purpose?: string };
    return payload.purpose === "2fa" && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

const twoFactorVerifySchema = z.object({
  challengeToken: z.string().min(10),
  // 6 digits, or an authenticator recovery code like "k7xm-q2pd".
  code: z.string().trim().regex(/^(\d{6}|[a-z0-9]{4}-?[a-z0-9]{4})$/i),
});

authRouter.post("/2fa/verify", async (req, res) => {
  const parsed = twoFactorVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter the 6-digit code" });
    return;
  }
  const userId = readChallenge(parsed.data.challengeToken);
  if (!userId) {
    res.status(401).json({ error: "Your sign-in window expired. Sign in again." });
    return;
  }
  const pending = await prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true } });
  let recoveryCodesLeft: number | undefined;
  if (pending?.totpEnabledAt) {
    const factor = await checkSecondFactor(userId, parsed.data.code);
    if (!factor.ok) {
      res.status(factor.status).json({ error: factor.error });
      return;
    }
    if (factor.usedRecoveryCode) recoveryCodesLeft = factor.recoveryCodesLeft;
  } else {
    const check = await verifyCode({ userId, purpose: "LOGIN", code: parsed.data.code });
    if (!check.ok) {
      res.status(400).json({ error: check.error, attemptsLeft: check.attemptsLeft });
      return;
    }
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const suspension = await currentSuspension(user.id);
  if (suspension) {
    res.status(403).json(suspendedResponse(suspension));
    return;
  }

  const ctx = deviceContext(req);
  const tokens = await issueTokens(user, ctx);
  void alertIfNewDevice(user, ctx, tokens.sessionId).catch((error) => console.error("[AUTH] new-device alert failed", error));
  const csrfToken = randomToken(16);
  console.log(`[AUTH] User ${user.id} completed two-factor sign-in. Secure-IP: ${anonymizeIP(req.ip || "unknown")}`);
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, refreshCookieOptions());
  res.cookie(csrfCookieName(), csrfToken, csrfCookieOptions());
  res.json({
    accessToken: tokens.accessToken,
    csrfToken,
    ...(recoveryCodesLeft !== undefined ? { recoveryCodesLeft } : {}),
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      banner: user.banner,
      bio: user.bio,
      status: user.status,
      premium: user.premium,
      premiumTier: user.premiumTier,
      corePlusActivatedAt: user.corePlusActivatedAt,
      corePlusBoostLevel: user.corePlusBoostLevel,
      corePlusStreakDays: user.corePlusStreakDays,
      appRole: user.appRole,
      createdAt: user.createdAt,
      emailVerified: user.emailVerified,
      deletionScheduledFor: user.deletionScheduledFor,
      isAdmin: hasAdminAccess(user.appRole, user.isAdmin),
    },
  });
});

authRouter.post("/2fa/resend", async (req, res) => {
  const userId = readChallenge(req.body?.challengeToken);
  if (!userId) {
    res.status(401).json({ error: "Your sign-in window expired. Sign in again." });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, phoneNumber: true, twoFactorChannels: true, totpEnabledAt: true } });
  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  if (user.totpEnabledAt) {
    res.status(400).json({ error: "Open your authenticator app for the code, or use one of your recovery codes." });
    return;
  }
  const challenge = await startTwoFactorChallenge(user);
  if (!challenge.ok) {
    res.status(429).json({ error: challenge.error ?? "Please wait before requesting another code" });
    return;
  }
  res.json({ ok: true, challengeToken: challenge.token, channels: challenge.channels, devCode: challenge.devCode });
});

authRouter.post("/refresh", async (req, res) => {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (!refreshToken) {
    res.status(401).json({ error: "Missing refresh token" });
    return;
  }

  const tokenHash = sha256(refreshToken);
  const session = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  // Reuse detection: every refresh replaces the token, so an old (already replaced) token
  // turning up again means it was copied. End that whole session on every device. A reuse
  // within a few seconds is just two tabs refreshing at once, so that only gets a 401.
  if (session?.revokedAt && Date.now() - session.revokedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
    const family = session.sessionId ?? session.id;
    const ended = await prisma.refreshToken.updateMany({
      where: { userId: session.userId, OR: [{ sessionId: family }, { id: family }], revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (ended.count) console.warn(`[AUTH] Reused refresh token for user ${session.userId}: session ${family} ended (${ended.count} token(s) revoked).`);
  }

  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    // A token replaced a moment ago is the other tab of the same sign-in refreshing at once. The
    // cookie jar is shared, so the newer cookie may already be set; leave it alone in that case.
    const replacedMomentsAgo = Boolean(session?.revokedAt && Date.now() - session.revokedAt.getTime() <= REFRESH_REUSE_GRACE_MS);
    if (!replacedMomentsAgo) res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());
    // Same code as losing the race below: the website retries once with the newer cookie instead of signing
    // this tab out. Someone replaying a copied token gains nothing from it: after the grace period it ends the session.
    res.status(401).json({ error: "Invalid refresh token", ...(replacedMomentsAgo ? { code: "REFRESH_TOKEN_ROTATED" } : {}) });
    return;
  }
  const suspension = await currentSuspension(session.userId);
  if (suspension) {
    res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());
    res.status(403).json(suspendedResponse(suspension));
    return;
  }

  // Rotation in one transaction: retire this token with a conditional write, then issue its
  // successor. When two requests bring the same token at the same moment (two tabs), both get
  // past the checks above, but only one can flip revokedAt from null; the other changes nothing
  // and is refused below. Before, both wrote revokedAt and both got a fresh token, so a copied
  // token used at the same time as the real one kept working and was never caught as reuse.
  const now = new Date();
  const ctx = deviceContext(req);
  const tokens = await prisma.$transaction(async (tx) => {
    const claimed = await tx.refreshToken.updateMany({
      where: { id: session.id, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    if (claimed.count !== 1) return null;
    // Same session, new token. Rows from before sessions were tracked start their chain here.
    return issueTokens(
      session.user,
      ctx,
      {
        sessionId: session.sessionId ?? session.id,
        signedInAt: session.signedInAt ?? session.createdAt,
        deviceLabel: session.deviceLabel,
        userAgent: session.userAgent,
      },
      tx,
    );
  });

  if (!tokens) {
    // Lost the race to a request with the same token, which is rotating it right now. That is the
    // grace case above (not theft), so the session is left alone. The winner's response sets the
    // new cookie in the shared cookie jar, so this one must not clear it.
    res.status(401).json({ error: "Invalid refresh token", code: "REFRESH_TOKEN_ROTATED" });
    return;
  }

  await logSessionRevocation({
    sessionId: session.id,
    userId: session.userId,
    reason: "refresh_rotation",
    req,
    metadata: {
      flow: "refresh",
      tokenRotation: true,
    },
  });

  const csrfToken = randomToken(16);
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, refreshCookieOptions());
  res.cookie(csrfCookieName(), csrfToken, csrfCookieOptions());
  res.json({ accessToken: tokens.accessToken, csrfToken });
});

authRouter.post("/logout", async (req, res) => {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;

  if (refreshToken) {
    const tokenHash = sha256(refreshToken);
    const session = await prisma.refreshToken.findFirst({
      where: { tokenHash },
      select: { id: true, userId: true, sessionId: true },
    });

    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (session?.sessionId) {
      // This device's live chat connection closes too, instead of receiving messages until it drops.
      void disconnectSessionSockets(session.userId, session.sessionId, "signed_out").catch((error) => console.error("[AUTH] socket revocation failed", error));
    }

    if (session) {
      await logSessionRevocation({
        sessionId: session.id,
        userId: session.userId,
        reason: "logout",
        req,
        metadata: {
          flow: "logout",
        },
      });
    }
  }

  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());
  res.clearCookie(csrfCookieName(), csrfCookieOptions());
  res.status(204).send();
});

authRouter.post("/verify-email", async (req, res) => {
  const { token } = req.body;
  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Token is required" });
    return;
  }

  const tokenHash = sha256(token);
  const user = await prisma.user.findFirst({
    where: {
      emailVerifyToken: tokenHash,
      emailVerifyExpires: { gt: new Date() },
    },
  });

  if (!user) {
    res.status(400).json({ error: "Invalid or expired verification token" });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      emailVerifyToken: null,
      emailVerifyExpires: null,
    },
  });

  res.json({ message: "Email verified successfully" });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      username: true,
      email: true,
      avatar: true,
      banner: true,
      bio: true,
      status: true,
      premium: true,
      premiumTier: true,
      corePlusActivatedAt: true,
      corePlusBoostLevel: true,
      corePlusStreakDays: true,
      clanTag: true,
      currentActivity: true,
      activityDetails: true,
      lastSeenAt: true,
      createdAt: true,
      emailVerified: true,
      appRole: true,
      isAdmin: true,
      birthdate: true,
      ageVerificationLevel: true,
      onboardedAt: true,
      deletionScheduledFor: true,
      economyAccounts: {
        select: {
          currencyType: true,
          balance: true,
        }
      },
    },
  });

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json({
    user: {
      ...user,
      birthdate: undefined,
      hasBirthdate: Boolean(user.birthdate),
      onboarded: Boolean(user.onboardedAt),
      economyAccounts: user.economyAccounts.map((account) => ({ currencyType: account.currencyType, balance: account.balance.toString() })),
      isAdmin: hasAdminAccess(user.appRole, user.isAdmin),
    },
  });
});

authRouter.patch("/me", requireAuth, async (req, res) => {
  const parsed = updateMeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  const requester = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { lifetimeMember: true },
  });

  const wantsBanner = Boolean(parsed.data.banner);
  const wantsAnimatedAvatar = typeof parsed.data.avatar === "string" && /\.gif(\?|$)/i.test(parsed.data.avatar);
  if ((wantsBanner || wantsAnimatedAvatar) && !keepsProfilePerksWithoutPlan(requester)) {
    const limits = await limitsForUser(req.user!.id);
    const allowed = (wantsBanner ? limits.profileBanner : true) && (wantsAnimatedAvatar ? limits.animatedAvatar : true);
    if (!allowed && !(await hasActiveFeatureEntitlement(req.user!.id, "TEAM_BRANDING_KIT"))) {
      res.status(402).json(upgradeRequired(
        wantsBanner ? "A profile banner is a Core+ perk." : "Animated avatars are a Core+ perk.",
        wantsBanner ? "PROFILE_BANNER" : "ANIMATED_AVATAR",
        "CORE",
      ));
      return;
    }
  }

  // Sending your current name back (forms often do) isn't a rename.
  const current = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { username: true, usernameChangedAt: true, avatar: true, banner: true } });

  // Pictures are checked when they are uploaded (lib/image-validation.ts). Here only an address
  // that is already this account's picture, or one of our own uploads, is accepted. Anything
  // else would let people point their picture at any outside site.
  for (const field of ["avatar", "banner"] as const) {
    const value = parsed.data[field];
    if (typeof value === "string" && current && value !== current[field] && !ownedProfileImageKey(value, req.user!.id)) {
      res.status(400).json({ error: "Upload a picture to change it. Links to other sites aren't accepted." });
      return;
    }
  }

  const newUsername = parsed.data.username?.trim();
  const renaming = Boolean(newUsername && current && newUsername !== current.username);
  if (renaming && newUsername) {
    const problem = usernameProblem(newUsername);
    if (problem) {
      res.status(400).json({ error: problem });
      return;
    }
    const caseOnly = newUsername.toLowerCase() === current!.username.toLowerCase();
    const nextAllowed = current!.usernameChangedAt ? current!.usernameChangedAt.getTime() + USERNAME_CHANGE_COOLDOWN_MS : 0;
    if (!caseOnly && nextAllowed > Date.now()) {
      res.status(429).json({ error: "You can change your username once a day.", retryAt: new Date(nextAllowed).toISOString() });
      return;
    }
    if (await usernameTaken(newUsername, req.user!.id)) {
      res.status(409).json({ error: "Username already in use" });
      return;
    }
  }

  const updated = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      ...(renaming ? { username: newUsername, usernameChangedAt: new Date() } : {}),
      ...(parsed.data.avatar !== undefined ? { avatar: parsed.data.avatar } : {}),
      ...(parsed.data.banner !== undefined ? { banner: parsed.data.banner } : {}),
      ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
      ...(parsed.data.clanTag !== undefined ? { clanTag: parsed.data.clanTag } : {}),
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.currentActivity !== undefined ? { currentActivity: parsed.data.currentActivity } : {}),
      ...(parsed.data.activityDetails !== undefined ? { activityDetails: parsed.data.activityDetails } : {}),
      lastSeenAt: new Date(),
    },
    select: {
      id: true,
      username: true,
      email: true,
      avatar: true,
      banner: true,
      bio: true,
      clanTag: true,
      status: true,
      premium: true,
      premiumTier: true,
      corePlusActivatedAt: true,
      corePlusBoostLevel: true,
      corePlusStreakDays: true,
      currentActivity: true,
      activityDetails: true,
      lastSeenAt: true,
      createdAt: true,
      emailVerified: true,
      appRole: true,
      isAdmin: true,
    },
  });

  res.json({
    user: {
      ...updated,
      isAdmin: hasAdminAccess(updated.appRole, updated.isAdmin),
    },
  });
});

authRouter.get("/verify-email", async (req, res) => {
  const token = req.query.token;
  if (typeof token !== "string") {
    res.status(400).json({ error: "Missing token" });
    return;
  }

  const user = await prisma.user.findFirst({
    where: {
      emailVerifyToken: sha256(token),
      emailVerifyExpires: { gt: new Date() },
    },
  });

  if (!user) {
    res.status(400).json({ error: "Invalid or expired verification token" });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      emailVerifyToken: null,
      emailVerifyExpires: null,
    },
  });

  res.json({ message: "Email verified" });
});

authRouter.post("/forgot-password", async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  // Same answer whether or not the address has an account, and the reset link only ever
  // goes to the inbox. (It used to be returned in this response, so knowing someone's
  // email was enough to take over their account.)
  if ("phone" in parsed.data) {
    if (!deliveryAvailable().sms) {
      res.status(503).json({ error: "Password reset by text isn't available yet. Use your email instead." });
      return;
    }
    const phone = normalizePhone(parsed.data.phone);
    if (!phone) {
      res.status(400).json({ error: "Enter a valid phone number with country code, e.g. +1 555 123 4567" });
      return;
    }
    // Same answer whether or not the number is on an account, sent before looking it up so the
    // response time doesn't tell either.
    res.status(200).json({ message: "If that number is verified on an account, we've texted it a 6-digit code. It works for 10 minutes." });
    void sendPhoneResetCode(phone).catch((error) => console.error("[AUTH] reset text failed", error));
    return;
  }

  // Same answer whether or not the address has an account, sent before the lookup: the work done
  // for a real account (checks, token, email) used to make its response measurably slower.
  res.status(200).json({ message: "If that email has an account, we've sent a link to reset the password. It works for 30 minutes." });
  void sendPasswordResetEmail(parsed.data.email.toLowerCase()).catch((error) => console.error("[AUTH] reset email failed", error));
});

/** Texts a reset code if the number is verified on an account. Runs after the response. */
async function sendPhoneResetCode(phone: string) {
  const owner = await prisma.user.findFirst({ where: { phoneNumber: phone, phoneVerified: true, deletedAt: null }, select: { id: true } });
  if (!owner) return;
  const result = await issueCode({ userId: owner.id, channel: "SMS", purpose: "RESET_PASSWORD", target: phone });
  if (!result.ok && !result.retryAfterSeconds) console.error("[AUTH] reset text failed", result.error);
  if (result.devCode) console.log(`[DEV SMS] reset code for ${maskPhone(phone)}: ${result.devCode}`);
}

/** Emails a reset link if the address has an account. Runs after the response. */
async function sendPasswordResetEmail(email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, username: true, email: true, deletedAt: true } });
  if (!user || user.deletedAt) return;

  // One reset email per window: a repeated request gets the same answer and no new link.
  const resetSubject = renderEmail("password-reset", { username: user.username, link: env.APP_WEB_URL, expiresIn: "30 minutes" }, emailContextFromEnv()).subject;
  if ((await duplicateWaitSeconds(user.id, "password-reset", resetSubject)) > 0) return;

  const resetToken = randomToken(24);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      resetToken: sha256(resetToken),
      resetTokenExpires: new Date(Date.now() + 1000 * 60 * 30),
    },
  });

  const link = `${env.APP_WEB_URL.replace(/\/+$/, "")}/reset-password?token=${encodeURIComponent(resetToken)}`;
  await sendTemplateEmail("password-reset", user.email, { username: user.username, link, expiresIn: "30 minutes" }, { userId: user.id });
}

authRouter.post("/reset-password", async (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  const user = await prisma.user.findFirst({
    where: {
      resetToken: sha256(parsed.data.token),
      resetTokenExpires: { gt: new Date() },
    },
  });

  if (!user) {
    res.status(400).json({ error: "Invalid or expired reset token" });
    return;
  }

  await setNewPassword(user.id, parsed.data.newPassword, req, "reset-password");
  res.status(200).json({ message: "Password reset successful" });
});

/** Reset with the code texted to a verified phone. */
authRouter.post("/reset-password/phone", async (req, res) => {
  const parsed = phoneResetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter your phone number, the 6-digit code and a new password (8+ characters)." });
    return;
  }
  // One answer for every failure. Different messages (or an attempts count) for a number that is on
  // an account would tell anyone which numbers are. Wrong guesses still use up the code's attempts.
  const failure = { error: "That code is wrong or has expired. Request a new one." };
  const phone = normalizePhone(parsed.data.phone);
  const user = phone ? await prisma.user.findFirst({ where: { phoneNumber: phone, phoneVerified: true, deletedAt: null }, select: { id: true } }) : null;
  if (!user) {
    res.status(400).json(failure);
    return;
  }
  const check = await verifyCode({ userId: user.id, purpose: "RESET_PASSWORD", code: parsed.data.code, channel: "SMS" });
  if (!check.ok || check.target !== phone) {
    res.status(400).json(failure);
    return;
  }
  await setNewPassword(user.id, parsed.data.newPassword, req, "reset-password-phone");
  res.status(200).json({ message: "Password reset successful" });
});

/** Which ways of reaching people work (the sign-in and reset pages only offer these). */
authRouter.get("/delivery", (_req, res) => {
  res.json(deliveryAvailable());
});

async function setNewPassword(userId: string, newPassword: string, req: Parameters<typeof logSessionRevocation>[0]["req"], flow: string) {
  const user = { id: userId };
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await hashPassword(newPassword),
      resetToken: null,
      resetTokenExpires: null,
    },
  });

  // Security notice to the account's address, whichever flow changed the password.
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true, username: true } });
  if (account) {
    const when = `${new Date().toLocaleString("en-GB", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" })} UTC`;
    void sendTemplateEmail("password-changed", account.email, { username: account.username, when }, { userId: user.id }).catch((error) =>
      console.error("[AUTH] password changed notice failed", error),
    );
  }

  const revokedSessions = await prisma.refreshToken.findMany({
    where: { userId: user.id, revokedAt: null },
    select: { id: true, userId: true },
  });

  await prisma.refreshToken.updateMany({
    where: { userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  // Live sockets from the old sessions go too, so a signed-in tab can't keep receiving data after a reset.
  void disconnectUserSockets(user.id, { reason: "password_changed" }).catch((error) => console.error("[AUTH] socket revocation failed", error));

  await Promise.all(
    revokedSessions.map((session) =>
      logSessionRevocation({
        sessionId: session.id,
        userId: user.id,
        reason: "password_reset",
        req,
        metadata: {
          flow,
          batchInvalidation: true,
        },
      }),
    ),
  );
}

/** Turn push off for one device (the browser's own subscription endpoint). */
authRouter.delete("/push-subscriptions", requireAuth, async (req, res) => {
  const endpoint = typeof req.body?.endpoint === "string" ? req.body.endpoint : "";
  if (!endpoint) {
    res.status(400).json({ error: "Missing endpoint" });
    return;
  }
  const removed = await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: req.user!.id } });
  res.json({ removed: removed.count });
});

const lastTestPush = new Map<string, number>();
/** Send a test notification to every device this account has push on. */
authRouter.post("/push-subscriptions/test", requireAuth, async (req, res) => {
  if (!pushConfigured()) {
    res.status(503).json({ error: "Push isn't set up on this server." });
    return;
  }
  const last = lastTestPush.get(req.user!.id) ?? 0;
  if (Date.now() - last < 10_000) {
    res.status(429).json({ error: "Wait a few seconds before sending another test." });
    return;
  }
  lastTestPush.set(req.user!.id, Date.now());
  const devices = await prisma.pushSubscription.count({ where: { userId: req.user!.id } });
  if (!devices) {
    res.status(400).json({ error: "Push isn't on for any of your devices yet." });
    return;
  }
  await dispatchPushNotification({ userId: req.user!.id, title: "Nexus Forge Gaming", body: "Push notifications are working on this device.", notificationId: `test-${Date.now()}` });
  res.json({ sent: devices });
});

authRouter.post("/push-subscriptions", requireAuth, async (req, res) => {
  const parsed = pushSubscriptionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  const subscription = await prisma.pushSubscription.upsert({
    where: { endpoint: parsed.data.endpoint },
    update: {
      userId: req.user!.id,
      p256dh: parsed.data.p256dh,
      auth: parsed.data.auth,
      deviceName: parsed.data.deviceName,
      platform: parsed.data.platform,
    },
    create: {
      userId: req.user!.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.p256dh,
      auth: parsed.data.auth,
      deviceName: parsed.data.deviceName,
      platform: parsed.data.platform,
    },
  });

  res.status(201).json({ subscription });
});

authRouter.post("/core-plus/activate", requireAuth, async (req, res) => {
  const parsed = activateCorePlusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }
  // With billing connected, Core+ comes from checkout (the Stripe webhook sets the tier).
  // Only staff may switch it on directly, for testing.
  if (billingEnforced()) {
    const actor = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { appRole: true, isAdmin: true } });
    if (!actor || !hasAdminAccess(actor.appRole, actor.isAdmin)) {
      res.status(402).json({ error: "Core+ is activated through checkout on the Pricing page.", code: "PAYMENT_REQUIRED" });
      return;
    }
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      corePlusBoostLevel: true,
      corePlusStreakDays: true,
      corePlusActivatedAt: true,
    },
  });

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const tier = parsed.data.tier ?? "PLUS";
  const minimumBoostByTier: Record<"CORE" | "PLUS" | "ELITE" | "INFINITE", number> = {
    CORE: 1,
    PLUS: 2,
    ELITE: 3,
    INFINITE: 5,
  };

  const updated = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      premium: true,
      premiumTier: tier,
      corePlusActivatedAt: user.corePlusActivatedAt ?? new Date(),
      corePlusBoostLevel: Math.max(user.corePlusBoostLevel, minimumBoostByTier[tier]),
      corePlusStreakDays: user.corePlusStreakDays > 0 ? user.corePlusStreakDays + 1 : 1,
    },
    select: {
      id: true,
      username: true,
      email: true,
      avatar: true,
      banner: true,
      bio: true,
      status: true,
      premium: true,
      premiumTier: true,
      corePlusActivatedAt: true,
      corePlusBoostLevel: true,
      corePlusStreakDays: true,
      clanTag: true,
      currentActivity: true,
      activityDetails: true,
      lastSeenAt: true,
      createdAt: true,
      emailVerified: true,
      appRole: true,
      isAdmin: true,
    },
  });

  res.status(200).json({
    user: {
      ...updated,
      isAdmin: hasAdminAccess(updated.appRole, updated.isAdmin),
    },
  });
});

authRouter.get("/core-plus/telemetry", requireAuth, async (req, res) => {
  // Platform-wide subscription numbers are business data: staff only.
  const viewer = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { appRole: true, isAdmin: true } });
  if (!viewer || !hasAdminAccess(viewer.appRole, viewer.isAdmin)) {
    res.status(403).json({ error: "Staff only" });
    return;
  }
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [activeMembers, upgradesToday, premiumUsers, boostStats] = await prisma.$transaction([
    prisma.user.count({
      where: {
        premium: true,
        premiumTier: { not: "NONE" },
      },
    }),
    prisma.user.count({
      where: {
        premium: true,
        corePlusActivatedAt: { gte: startOfToday },
      },
    }),
    prisma.user.findMany({
      where: {
        premium: true,
        premiumTier: { not: "NONE" },
      },
      select: {
        premiumTier: true,
      },
    }),
    prisma.user.aggregate({
      where: {
        premium: true,
        premiumTier: { not: "NONE" },
      },
      _avg: {
        corePlusBoostLevel: true,
      },
      _max: {
        corePlusBoostLevel: true,
      },
    }),
  ]);

  const tierDistribution = {
    CORE: 0,
    PLUS: 0,
    ELITE: 0,
    INFINITE: 0,
  };

  for (const row of premiumUsers) {
    if (row.premiumTier in tierDistribution) {
      tierDistribution[row.premiumTier as keyof typeof tierDistribution] += 1;
    }
  }

  res.json({
    telemetry: {
      activeMembers,
      upgradesToday,
      tierDistribution,
      avgBoostLevel: Number((boostStats._avg.corePlusBoostLevel ?? 0).toFixed(2)),
      highestBoostLevel: boostStats._max.corePlusBoostLevel ?? 0,
    },
  });
});
