"use strict";

// Keys are made in memory for each run; nothing is written to disk.

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const manifest = require("../lib/update-manifest");
const { checkUpdateSigningKey } = require("../build-hooks/before-pack");

const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
const publicBase64 = manifest.publicKeyToBase64(publicKey);
const verify = (value, options) => manifest.verifyManifestSignature(value, { publicKey: publicBase64, ...options });
const later = "2999-01-01T00:00:00Z";

test("only a manifest signed with the built-in key verifies", () => {
  const signed = manifest.signManifest({ version: "9.0.0", expires: later }, privateKey);
  assert.equal(verify(signed).ok, true);
  assert.equal(verify({ ...signed, version: "9.0.1" }).code, "bad-signature");
  assert.equal(verify({ version: "9.0.0" }).code, "unsigned");
  assert.equal(manifest.verifyManifestSignature(signed, { publicKey: null }).code, "no-key");
});

test("a signature from a different key is refused", () => {
  const other = crypto.generateKeyPairSync("ed25519");
  const signed = manifest.signManifest({ version: "9.0.0", expires: later }, other.privateKey);
  assert.equal(verify(signed).code, "wrong-key");
  // Without the keyId hint the signature itself still fails.
  const { keyId, ...signature } = signed.signature;
  assert.equal(verify({ ...signed, signature }).code, "bad-signature");
});

test("a missing, past or unreadable expiry date refuses the manifest", () => {
  assert.equal(verify(manifest.signManifest({ version: "9.0.0" }, privateKey)).code, "no-expiry");
  const now = Date.parse("2027-01-01T00:00:00Z");
  const sign = (expires) => manifest.signManifest({ version: "9.0.0", expires }, privateKey);
  assert.equal(verify(sign("2027-02-01T00:00:00Z"), { now }).ok, true);
  assert.equal(verify(sign("2026-12-01T00:00:00Z"), { now }).code, "expired");
  assert.equal(verify(sign("soon"), { now }).code, "expired");
});

test("the signing tool's output verifies in the app, with or without a byte order mark", async () => {
  const { signManifestText } = await import("../../../scripts/desktop-update-signing/sign-manifest.mjs");
  const source = '\uFEFF{"version":"9.0.0","notes":["a"],"expires":"2000-01-01T00:00:00Z"}';
  const now = Date.parse("2027-01-01T00:00:00Z");
  const signed = JSON.parse(signManifestText(source, privateKey, { now }));
  assert.equal(signed.expires, "2027-04-01T00:00:00.000Z");
  assert.equal(verify(signed, { now }).ok, true);
  assert.equal(JSON.parse(signManifestText(source, privateKey, { now, days: 365 })).expires, "2028-01-01T00:00:00.000Z");
  for (const days of [0, 366, 1.5]) assert.throws(() => signManifestText(source, privateKey, { days }), RangeError);
});

test("the release check fails on an unsigned manifest only once a key is built in", async () => {
  const { checkManifestText } = await import("../../../scripts/desktop-update-signing/verify-manifest.mjs");
  const unsigned = '{"version":"9.0.0"}';
  assert.equal(checkManifestText(unsigned, null).ok, true);
  assert.match(checkManifestText(unsigned, null).message, /WARNING/);
  assert.equal(checkManifestText(unsigned, publicBase64).ok, false);
  const signed = manifest.signManifest({ version: "9.0.0", expires: later }, privateKey);
  assert.equal(checkManifestText(JSON.stringify(signed), publicBase64).ok, true);
});

test("the key generator treats only paths under the repository as inside it", async () => {
  const { isInside } = await import("../../../scripts/desktop-update-signing/generate-key.mjs");
  const win = require("node:path").win32;
  const inside = (file) => isInside("D:\\repo", file, win);
  assert.equal(inside("D:\\repo\\..key.pem"), true);
  assert.equal(inside("D:\\repo"), true);
  assert.equal(inside("D:\\key.pem"), false);
  assert.equal(inside("E:\\repo\\key.pem"), false);
});

test("release notes and download addresses are filtered", () => {
  const info = manifest.readUpdateInfo(
    { version: "9.0.0", downloadUrl: "setup.exe", downloadUrls: ["https://evil.example/x.exe?token=1", "setup.exe", 7], notes: ["a", 5, " "] },
    { manifestUrl: "https://nfgcord.com/desktop-update.json", isAllowedUrl: (url) => url.startsWith("https://nfgcord.com/") },
  );
  assert.deepEqual(info.downloadUrls, ["https://nfgcord.com/setup.exe"]);
  assert.deepEqual(info.refusedUrls, ["https://evil.example"]);
  assert.deepEqual(info.notes, ["a"]);
});

test("packaging is refused without a usable update-signing key", () => {
  assert.throws(() => checkUpdateSigningKey(null), /not set/);
  assert.throws(() => checkUpdateSigningKey(""), /not a valid/);
  assert.throws(() => checkUpdateSigningKey("MCowBQYDK2VwAyEA"), /not a valid/);
  assert.doesNotThrow(() => checkUpdateSigningKey(publicBase64));
});
