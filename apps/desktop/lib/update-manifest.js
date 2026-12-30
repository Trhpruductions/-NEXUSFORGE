"use strict";

// Reading and checking desktop-update.json. No Electron here, so it can be tested directly, and the signing tools in
// scripts/desktop-update-signing/ load this same file, so the app and the tools always agree on what is signed.
//
// The manifest stays the plain JSON file that 1.0.17 and older read; the signature is one extra field they ignore:
//   "signature": { "algorithm": "ed25519", "keyId": "<16 hex>", "value": "<base64>" }
// It covers every other field (version, sha256, download URLs, forceUpdate, notes, and anything added later), so none
// of them can be changed without the private key. The signed bytes are SIGNATURE_CONTEXT followed by the manifest
// without its "signature" field, written as JSON with object keys sorted and no spaces (canonicalManifest). Spacing,
// key order and line endings in the file itself therefore do not matter; any change to a value does.
//
// Anything that does not verify (no key built in, no signature, a bad or foreign signature) counts as "no update":
// nothing is downloaded or installed.

const crypto = require("node:crypto");
const { normalizeSha256 } = require("./integrity");

const SIGNATURE_CONTEXT = "nexusforge-desktop-update-manifest/v1\n";
const SIGNATURE_FIELD = "signature";
const SIGNATURE_ALGORITHM = "ed25519";
/** x.y.z only, as the manifest validator requires; anything else is not an update. */
const VERSION_PATTERN = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
const MAX_NOTES = 12;
const MAX_NOTE_LENGTH = 400;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** JSON with object keys sorted and no spaces. Only what JSON.parse can produce is accepted. */
function canonicalJson(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  switch (typeof value) {
    case "string":
      return JSON.stringify(value);
    case "boolean":
      return value ? "true" : "false";
    case "number":
      if (!Number.isFinite(value)) throw new TypeError("a manifest number must be finite");
      return JSON.stringify(value);
    case "object":
      return `{${Object.keys(value)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
        .join(",")}}`;
    default:
      throw new TypeError(`a manifest cannot hold a ${typeof value}`);
  }
}

/** The manifest without its signature field, in canonical form. */
function canonicalManifest(manifest) {
  if (!isPlainObject(manifest)) throw new TypeError("the manifest must be a JSON object");
  return `{${Object.keys(manifest)
    .filter((key) => key !== SIGNATURE_FIELD)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(manifest[key])}`)
    .join(",")}}`;
}

/** The exact bytes the signature covers. */
function signedBytes(manifest) {
  return Buffer.from(`${SIGNATURE_CONTEXT}${canonicalManifest(manifest)}`, "utf8");
}

/** An Ed25519 public KeyObject from base64 SPKI DER (what generate-key.mjs prints) or PEM, or null. */
function parsePublicKey(value) {
  if (value && typeof value === "object" && value.type === "public") {
    return value.asymmetricKeyType === SIGNATURE_ALGORITHM ? value : null;
  }
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  let key;
  try {
    if (text.includes("-----BEGIN PUBLIC KEY-----")) {
      key = crypto.createPublicKey(text);
    } else {
      const compact = text.replace(/\s+/g, "");
      if (!BASE64.test(compact)) return null;
      key = crypto.createPublicKey({ key: Buffer.from(compact, "base64"), format: "der", type: "spki" });
    }
  } catch {
    return null;
  }
  return key.asymmetricKeyType === SIGNATURE_ALGORITHM ? key : null;
}

/** One-line base64 SPKI DER, the form embedded in lib/update-signing-key.js. */
function publicKeyToBase64(publicKey) {
  return publicKey.export({ format: "der", type: "spki" }).toString("base64");
}

/** A short fingerprint of a public key (first 16 hex characters of the SHA-256 of its SPKI DER), for logs. */
function keyIdOf(publicKey) {
  return crypto.createHash("sha256").update(publicKey.export({ format: "der", type: "spki" })).digest("hex").slice(0, 16);
}

/**
 * The manifest with a fresh signature (any old one is replaced; the other fields keep their order). privateKey: an
 * Ed25519 private KeyObject. Used by sign-manifest.mjs and the tests; the app itself only verifies.
 */
function signManifest(manifest, privateKey) {
  if (!privateKey || privateKey.type !== "private" || privateKey.asymmetricKeyType !== SIGNATURE_ALGORITHM) {
    throw new TypeError("an Ed25519 private key is needed to sign the manifest");
  }
  const value = crypto.sign(null, signedBytes(manifest), privateKey).toString("base64");
  const signed = { ...manifest };
  delete signed[SIGNATURE_FIELD];
  signed[SIGNATURE_FIELD] = { algorithm: SIGNATURE_ALGORITHM, keyId: keyIdOf(crypto.createPublicKey(privateKey)), value };
  return signed;
}

const refuse = (code, reason) => ({ ok: false, code, reason });

/**
 * Whether `manifest` (parsed JSON) carries a valid signature from `publicKey` (anything parsePublicKey accepts).
 * Returns { ok: true, keyId } or { ok: false, code, reason }. Codes: no-key, not-object, unsigned, bad-format,
 * wrong-key, bad-signature, no-expiry, expired.
 */
function verifyManifestSignature(manifest, { publicKey, now = Date.now() } = {}) {
  const key = parsePublicKey(publicKey);
  if (!key) {
    return refuse(
      "no-key",
      "This version of the app has no update-signing public key built in (lib/update-signing-key.js), so it cannot check update manifests. Updates are refused.",
    );
  }
  if (!isPlainObject(manifest)) return refuse("not-object", "The update manifest is not a JSON object.");
  const signature = manifest[SIGNATURE_FIELD];
  if (signature === undefined) return refuse("unsigned", "The update manifest is not signed.");
  if (!isPlainObject(signature) || signature.algorithm !== SIGNATURE_ALGORITHM || typeof signature.value !== "string") {
    return refuse("bad-format", "The update manifest's signature is not in the expected format.");
  }
  const value = signature.value.trim();
  const bytes = BASE64.test(value) ? Buffer.from(value, "base64") : null;
  if (!bytes || bytes.length !== 64) return refuse("bad-format", "The update manifest's signature is not in the expected format.");
  const keyId = keyIdOf(key);
  if (signature.keyId !== undefined && signature.keyId !== keyId) {
    return refuse("wrong-key", "The update manifest was signed with a different key than the one built into this version.");
  }
  let data;
  try {
    data = signedBytes(manifest);
  } catch {
    return refuse("bad-format", "The update manifest holds values that cannot be signed.");
  }
  let valid = false;
  try {
    valid = crypto.verify(null, data, key, bytes);
  } catch {
    valid = false;
  }
  if (!valid) return refuse("bad-signature", "The update manifest's signature does not match its contents.");
  // Signed "expires" (an ISO date), required: stops an old manifest being served again. Unreadable counts as expired.
  if (manifest.expires === undefined) return refuse("no-expiry", "The update manifest has no expiry date.");
  const until = typeof manifest.expires === "string" ? Date.parse(manifest.expires) : NaN;
  if (!(until > now)) return refuse("expired", "The update manifest has expired.");
  return { ok: true, code: "ok", keyId };
}

/** Release notes as plain strings: at most MAX_NOTES, each trimmed and at most MAX_NOTE_LENGTH characters. */
function readReleaseNotes(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((item) => typeof item === "string")
    .map((item) => item.trim().slice(0, MAX_NOTE_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_NOTES);
}

/**
 * The update a (verified) manifest offers. Download addresses may be relative to the manifest's own address; they are
 * resolved against manifestUrl, and only those isAllowedUrl accepts are kept (the rest are listed in `refusedUrls` as
 * origins only, for the log). version is null unless it is x.y.z; sha256 is null unless it is 64 hex characters.
 */
function readUpdateInfo(manifest, { manifestUrl, isAllowedUrl } = {}) {
  const source = isPlainObject(manifest) ? manifest : {};
  const rawVersion = typeof source.version === "string" ? source.version.trim() : "";
  const version = VERSION_PATTERN.test(rawVersion) ? rawVersion : null;
  const candidates = [source.downloadUrl, ...(Array.isArray(source.downloadUrls) ? source.downloadUrls : [])];
  const downloadUrls = [];
  const refusedUrls = [];
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate.trim()) continue;
    let resolved;
    try {
      resolved = new URL(candidate.trim(), manifestUrl || undefined).toString();
    } catch {
      continue;
    }
    if (downloadUrls.includes(resolved)) continue;
    if (typeof isAllowedUrl === "function" && isAllowedUrl(resolved)) {
      downloadUrls.push(resolved);
    } else {
      let origin = "invalid-url";
      try {
        origin = new URL(resolved).origin;
      } catch {
        // keep the placeholder
      }
      refusedUrls.push(origin);
    }
  }
  return {
    version,
    notes: readReleaseNotes(source.notes),
    downloadUrls,
    refusedUrls,
    sha256: normalizeSha256(source.sha256),
    forceUpdate: source.forceUpdate === true || source.required === true || source.mandatory === true || source.forceRequired === true,
  };
}

module.exports = {
  SIGNATURE_CONTEXT,
  SIGNATURE_FIELD,
  SIGNATURE_ALGORITHM,
  VERSION_PATTERN,
  canonicalJson,
  canonicalManifest,
  signedBytes,
  parsePublicKey,
  publicKeyToBase64,
  keyIdOf,
  signManifest,
  verifyManifestSignature,
  readReleaseNotes,
  readUpdateInfo,
};
