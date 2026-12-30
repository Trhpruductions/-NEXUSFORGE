import express, { Router, type RequestHandler } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { cheapestTierWith, limitsFor, PLANS, upgradeRequired } from "../lib/plans.js";
import {
  createLocalUploadUrl,
  createUploadUrl,
  EmptyUploadError,
  INLINE_UPLOAD_EXTENSION,
  storageConfigured,
  uploadTypeFor,
  UploadTooLargeError,
  verifyLocalUploadToken,
  writeLocalUploadStream,
} from "../lib/storage.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { requireCsrf } from "../middleware/csrf.js";

const presignSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(3).max(120),
  size: z.number().int().positive(),
});

/** Upload links one account may be given per hour. */
export const UPLOAD_LINKS_PER_HOUR = 120;

/**
 * Counts upload links per account in fixed one-hour windows (in memory; this is the only API process). Without
 * it one account could ask for links as fast as the global limit allows and fill the disk or bucket within
 * minutes. A real cap on stored bytes per account needs a usage column in the database.
 */
export function createUploadLinkLimiter(options: { limit?: number; windowMs?: number; maxTracked?: number } = {}) {
  const limit = options.limit ?? UPLOAD_LINKS_PER_HOUR;
  const windowMs = options.windowMs ?? 60 * 60 * 1000;
  const maxTracked = options.maxTracked ?? 50_000;
  const windows = new Map<string, { start: number; count: number }>();
  return {
    /** Counts one link for this account; false (with the wait) once the hour's links are used up. */
    take(userId: string, now = Date.now()): { ok: true } | { ok: false; retryAfterMs: number } {
      let entry = windows.get(userId);
      if (entry && now - entry.start >= windowMs) {
        windows.delete(userId);
        entry = undefined;
      }
      if (!entry) {
        if (windows.size >= maxTracked) {
          // Keep the map bounded: drop finished windows, then the oldest ones.
          for (const [id, held] of windows) if (now - held.start >= windowMs) windows.delete(id);
          for (const id of windows.keys()) {
            if (windows.size < maxTracked) break;
            windows.delete(id);
          }
        }
        entry = { start: now, count: 0 };
        windows.set(userId, entry);
      }
      if (entry.count >= limit) return { ok: false, retryAfterMs: entry.start + windowMs - now };
      entry.count += 1;
      return { ok: true };
    },
    get tracked() {
      return windows.size;
    },
  };
}

const uploadLinks = createUploadLinkLimiter();

export const uploadsRouter = Router();

uploadsRouter.use(requireAuth);
uploadsRouter.use(requireCsrf);

uploadsRouter.post("/presign", async (req, res) => {
  const parsed = presignSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { premium: true, premiumTier: true },
  });

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const limits = limitsFor(user);
  const maxBytes = limits.uploadBytes;
  // Local storage behind https is capped by the proxy (see the proxy branch below). A plan that is only
  // allowed above that cap cannot be delivered, so the upgrade offer and the message use the deliverable size.
  const deliverableCap = !storageConfigured() && /^https:/i.test(env.API_PUBLIC_URL ?? "") ? env.LOCAL_UPLOAD_PROXY_MAX_BYTES : Number.POSITIVE_INFINITY;
  const deliverable = (bytes: number) => Math.min(bytes, deliverableCap);
  if (parsed.data.size > maxBytes) {
    const mb = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;
    const biggest = PLANS.INFINITE.uploadBytes;
    // A bigger plan would allow it: offer the upgrade. Otherwise it's just too big.
    if (limits.enforced && parsed.data.size <= biggest) {
      res.status(402).json(upgradeRequired(`Files can be up to ${mb(deliverable(maxBytes))} on your plan.`, "UPLOAD_SIZE", cheapestTierWith((plan) => deliverable(plan.uploadBytes) >= parsed.data.size)));
      return;
    }
    res.status(413).json({ error: `Files can be up to ${mb(deliverable(maxBytes))}.` });
    return;
  }

  // Same list for the bucket and the local disk (the bucket used to skip it).
  if (!uploadTypeFor(parsed.data.contentType)) {
    res.status(415).json({ error: "That file type can't be uploaded. Use an image, video, audio, PDF or text file." });
    return;
  }

  if (!storageConfigured()) {
    // Self-hosted fallback: store on this machine (see lib/storage.ts).
    // Behind the public tunnel every upload passes through Cloudflare, which drops bodies over
    // 100 MB before they reach us. Say so here, in plain words, instead of letting the browser
    // hit an HTML error page mid-upload. Direct-to-bucket uploads (S3/R2) don't have this cap.
    const throughProxy = /^https:/i.test(env.API_PUBLIC_URL ?? "");
    const proxyCap = Math.min(maxBytes, env.LOCAL_UPLOAD_PROXY_MAX_BYTES);
    if (throughProxy && parsed.data.size > proxyCap) {
      res.status(413).json({
        error: `Files over ${Math.round(proxyCap / (1024 * 1024))} MB can't be uploaded yet. Our hosting caps single uploads at ${Math.round(env.LOCAL_UPLOAD_PROXY_MAX_BYTES / (1024 * 1024))} MB during the beta; bigger uploads come with the storage upgrade.`,
        code: "UPLOAD_PROXY_LIMIT",
      });
      return;
    }
    if (!takeUploadLink(req.user!.id, res)) return;
    // The link takes no more than the declared size, as a signed bucket link does.
    res.status(201).json(createLocalUploadUrl({ userId: req.user!.id, filename: parsed.data.filename, contentType: parsed.data.contentType, maxBytes: parsed.data.size }));
    return;
  }

  if (!takeUploadLink(req.user!.id, res)) return;
  const result = await createUploadUrl({
    userId: req.user!.id,
    filename: parsed.data.filename,
    contentType: parsed.data.contentType,
    size: parsed.data.size,
    maxBytes,
  });

  res.status(201).json(result);
});

/** Counts an issued link against the account's hourly allowance; answers 429 when it is used up. */
function takeUploadLink(userId: string, res: express.Response): boolean {
  const verdict = uploadLinks.take(userId);
  if (verdict.ok) return true;
  const minutes = Math.max(1, Math.ceil(verdict.retryAfterMs / 60_000));
  res.setHeader("Retry-After", String(Math.ceil(verdict.retryAfterMs / 1000)));
  res.status(429).json({ error: `You've uploaded a lot of files in the last hour. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, code: "UPLOAD_RATE_LIMIT" });
  return false;
}

/**
 * Receives the bytes for a local presigned upload. Mounted in index.ts ahead of the JSON
 * parser and the auth/CSRF middleware: like an S3 presigned PUT, the token is the
 * credential, and the browser sends the raw file body.
 *
 * The link is checked before a single byte is read, and the body is streamed to disk with a hard cap, so a
 * request without a valid link costs nothing and no upload is ever held in memory. (It used to read the whole
 * body, up to the largest plan's limit, into memory before checking the link: an easy way to exhaust memory.)
 */
export const localUploadPutHandler: RequestHandler[] = [
  async (req, res) => {
    const claims = typeof req.query.token === "string" ? verifyLocalUploadToken(req.query.token) : null;
    if (!claims) {
      res.status(403).json({ error: "Upload link is invalid or has expired." });
      return;
    }
    const contentType = (req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
    if (contentType !== claims.contentType) {
      res.status(400).json({ error: "Content type doesn't match the upload link." });
      return;
    }
    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && (declared > claims.maxBytes || declared === 0)) {
      res.status(413).json({ error: "File is empty or larger than allowed." });
      return;
    }
    try {
      await writeLocalUploadStream(claims.key, req, claims.maxBytes);
    } catch (error) {
      if (error instanceof UploadTooLargeError || error instanceof EmptyUploadError) {
        if (!res.headersSent) res.status(413).json({ error: "File is empty or larger than allowed." });
        return;
      }
      if ((error as NodeJS.ErrnoException).code === "EEXIST") {
        res.status(409).json({ error: "This upload link was already used." });
        return;
      }
      // The sender gave up part-way: the partial file is already gone and there is nobody to answer.
      if (req.destroyed || (error as NodeJS.ErrnoException).code === "ERR_STREAM_PREMATURE_CLOSE") return;
      throw error;
    }
    res.status(200).end();
  },
];

/** Serves locally stored uploads, sandboxed so nothing uploaded can run as this origin. */
export const localUploadsStatic: RequestHandler[] = [
  (_req, res, next) => {
    res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static(env.UPLOAD_DIR, {
    fallthrough: false,
    index: false,
    dotfiles: "deny",
    maxAge: "7d",
    immutable: true,
    setHeaders: (res, filePath) => {
      // Only inert media types are accepted at upload; still, only pictures, video and audio
      // are shown inline. PDF, text and anything else download as a file.
      if (!INLINE_UPLOAD_EXTENSION.test(filePath)) {
        res.setHeader("Content-Disposition", "attachment");
      }
    },
  }),
];
