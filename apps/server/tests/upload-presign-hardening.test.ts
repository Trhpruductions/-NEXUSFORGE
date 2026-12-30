import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The env schema is read when config/env.ts loads: throwaway secrets, no real database, a temporary upload folder.
const uploadDir = await mkdtemp(join(tmpdir(), "nf-presign-test-"));
process.env.JWT_ACCESS_SECRET ??= randomBytes(32).toString("hex");
process.env.JWT_REFRESH_SECRET ??= randomBytes(32).toString("hex");
process.env.DATABASE_URL ??= "postgresql://localhost/unused";
process.env.UPLOAD_DIR = uploadDir;

const { S3Client } = await import("@aws-sdk/client-s3");
const express = (await import("express")).default;
const storage = await import("../src/lib/storage.js");
const { createUploadLinkLimiter, localUploadsStatic, UPLOAD_LINKS_PER_HOUR } = await import("../src/routes/uploads.routes.js");

test.after(() => rm(uploadDir, { recursive: true, force: true }));

// ---------------------------------------------------------------------------
// One list of uploadable types, and the stored extension comes from it
// ---------------------------------------------------------------------------

test("pages, SVG and unknown binaries can't be uploaded; media, PDF and text can", () => {
  for (const type of ["text/html", "image/svg+xml", "application/octet-stream", "application/javascript", "application/xhtml+xml", "IMAGE/PNG"]) {
    assert.equal(storage.uploadTypeFor(type), null, type);
  }
  assert.deepEqual(storage.uploadTypeFor("image/png"), { contentType: "image/png", ext: "png", inline: true });
  assert.equal(storage.uploadTypeFor("application/pdf")?.inline, false);
  assert.equal(storage.uploadTypeFor("text/plain")?.inline, false);
});

test("the stored extension comes from the checked type, never the uploader's file name", () => {
  const png = storage.uploadTypeFor("image/png")!;
  const name = storage.storedUploadName("invoice.html", png, 1700000000000);
  assert.match(name, /^1700000000000-[0-9a-f-]{36}-invoice\.png$/);
  // A double extension can't survive: dots in the name become underscores.
  assert.match(storage.storedUploadName("evil.svg.html", png), /-evil_svg\.png$/);
  assert.match(storage.storedUploadName("../../etc/passwd", storage.uploadTypeFor("text/plain")!), /-______etc_passwd\.txt$/);
  assert.match(storage.storedUploadName(".htaccess", png), /-file\.png$/);
});

test("a local upload link refuses a page, and takes no more than the declared size", () => {
  assert.throws(() => storage.createLocalUploadUrl({ userId: "u1", filename: "x.html", contentType: "text/html", maxBytes: 10 }), storage.UnsupportedUploadTypeError);
  const link = storage.createLocalUploadUrl({ userId: "u1", filename: "clip.html", contentType: "video/mp4", maxBytes: 1234 });
  assert.match(link.key, /^u1\/\d+-[0-9a-f-]{36}-clip\.mp4$/);
  assert.deepEqual(link.headers, { "Content-Type": "video/mp4" });
  const token = new URL(link.uploadUrl).searchParams.get("token")!;
  const claims = storage.verifyLocalUploadToken(token);
  assert.equal(claims?.maxBytes, 1234);
  assert.equal(claims?.contentType, "video/mp4");
});

// ---------------------------------------------------------------------------
// S3/R2: the presigned PUT carries the size and the type in its signature
// ---------------------------------------------------------------------------

// Fake credentials and a made-up endpoint: presigning is pure computation, nothing is sent anywhere.
const fakeBucket = new S3Client({
  region: "auto",
  credentials: { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "not-a-real-secret" },
  endpoint: "https://example-account.r2.cloudflarestorage.invalid",
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

test("a bucket upload link signs Content-Length and Content-Type, so the bucket refuses a bigger file or another type", async () => {
  const url = new URL(
    await storage.presignUploadPut(fakeBucket, "bucket", { key: "uploads/u1/a.png", type: storage.uploadTypeFor("image/png")!, size: 4096, maxBytes: 50 * 1024 * 1024, userId: "u1" }),
  );
  const signed = (url.searchParams.get("X-Amz-SignedHeaders") ?? "").split(";");
  assert.ok(signed.includes("content-length"), `signed headers: ${signed.join(";")}`);
  assert.ok(signed.includes("content-type"), `signed headers: ${signed.join(";")}`);
  // Not signed yet: the current web client doesn't send it, and a signed header it leaves out fails the upload.
  assert.ok(!signed.includes("content-disposition"));
  assert.equal(url.searchParams.get("X-Amz-Expires"), "300");
});

test("the declared size is part of the signature: another size gives another link", async () => {
  const input = { key: "uploads/u1/a.png", type: storage.uploadTypeFor("image/png")!, maxBytes: 100, userId: "u1" };
  const [small, big] = await Promise.all([storage.presignUploadPut(fakeBucket, "bucket", { ...input, size: 10 }), storage.presignUploadPut(fakeBucket, "bucket", { ...input, size: 11 })]);
  const signature = (link: string) => new URL(link).searchParams.get("X-Amz-Signature");
  const date = (link: string) => new URL(link).searchParams.get("X-Amz-Date");
  if (date(small) === date(big)) assert.notEqual(signature(small), signature(big));
});

// ---------------------------------------------------------------------------
// Local files: only media shows inline
// ---------------------------------------------------------------------------

test("local PDF and text uploads download as files; pictures and video show inline; all are nosniff", async () => {
  await mkdir(join(uploadDir, "u1"), { recursive: true });
  for (const name of ["a.png", "b.pdf", "c.txt", "d.mp4", "e.html"]) await writeFile(join(uploadDir, "u1", name), "x");
  const app = express();
  app.use("/uploads", ...localUploadsStatic);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  try {
    const { port } = server.address() as AddressInfo;
    const get = (name: string) => fetch(`http://127.0.0.1:${port}/uploads/u1/${name}`);
    for (const [name, attachment] of [["a.png", false], ["d.mp4", false], ["b.pdf", true], ["c.txt", true], ["e.html", true]] as const) {
      const response = await get(name);
      assert.equal(response.status, 200, name);
      assert.equal(response.headers.get("content-disposition") === "attachment", attachment, `${name} content-disposition`);
      assert.equal(response.headers.get("x-content-type-options"), "nosniff", name);
      await response.arrayBuffer();
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// ---------------------------------------------------------------------------
// Upload links per account per hour
// ---------------------------------------------------------------------------

test("an account gets at most 120 upload links an hour, then a wait until its hour is up", () => {
  assert.equal(UPLOAD_LINKS_PER_HOUR, 120);
  const limiter = createUploadLinkLimiter();
  const start = 1_700_000_000_000;
  for (let i = 0; i < 120; i += 1) assert.deepEqual(limiter.take("u1", start + i), { ok: true });
  const refused = limiter.take("u1", start + 1000);
  assert.equal(refused.ok, false);
  assert.equal(!refused.ok && refused.retryAfterMs, 60 * 60 * 1000 - 1000);
  // Someone else is counted separately.
  assert.deepEqual(limiter.take("u2", start + 1000), { ok: true });
  // A new hour starts a new count.
  assert.deepEqual(limiter.take("u1", start + 60 * 60 * 1000), { ok: true });
});

test("the upload link counter stays bounded however many accounts it sees", () => {
  const limiter = createUploadLinkLimiter({ limit: 2, windowMs: 1000, maxTracked: 50 });
  for (let i = 0; i < 500; i += 1) limiter.take(`user-${i}`, 5000);
  assert.ok(limiter.tracked <= 50, `tracked ${limiter.tracked}`);
  // The newest account's count survived the trimming.
  limiter.take("user-499", 5000);
  assert.equal(limiter.take("user-499", 5000).ok, false);
});
