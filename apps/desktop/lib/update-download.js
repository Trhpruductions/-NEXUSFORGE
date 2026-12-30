"use strict";

// Downloads an update installer to disk with limits. No Electron here, so it can be tested against a local server.
// On top of the SHA-256 check in integrity.js (which still runs after every download and again before launch):
//   - a download that receives no bytes for STALL_TIMEOUT_MS is aborted (it used to wait forever, which also blocked
//     every later update attempt because "downloading" never cleared),
//   - a response that takes longer than RESPONSE_TIMEOUT_MS to start is aborted,
//   - an installer larger than MAX_INSTALLER_BYTES is refused, whether the server announces the size or not,
//   - a body shorter than the size the server announced is refused,
//   - the partial file is always removed when a download does not finish,
//   - the manifest and installers come only from the update hosts below, over https, and every redirect on the way is
//     checked against the same list (fetch's own redirect following is never used).

const fs = require("node:fs");
const path = require("node:path");
const { isLoopbackHostname } = require("./origin-rules");

const MAX_INSTALLER_BYTES = 300 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 64 * 1024;
const STALL_TIMEOUT_MS = 60 * 1000;
const RESPONSE_TIMEOUT_MS = 15 * 1000;
const MANIFEST_TIMEOUT_MS = 10 * 1000;
const MAX_REDIRECTS = 5;
const PARTIAL_SUFFIX = ".download";
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/** The only hosts the packaged app takes update manifests and installers from (https, default port). */
const UPDATE_HOSTS = Object.freeze(["trhpruductions.github.io", "nfgcord.com", "www.nfgcord.com"]);

class UpdateDownloadError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "UpdateDownloadError";
    this.code = code;
  }
}

/** Origin only, for messages and logs: a full address can carry tokens in its query. */
function originOnly(value) {
  try {
    return new URL(String(value)).origin;
  } catch {
    return "invalid-url";
  }
}

/**
 * Whether the app may fetch update files from `value`. The packaged app: https on the default port to UPDATE_HOSTS
 * only, with no user name or password in the address. Dev builds also accept loopback addresses (local test servers,
 * http too) and the origins listed in devOrigins (the configured test manifest's origin).
 */
function isAllowedUpdateUrl(value, { isPackaged, devOrigins = [] } = {}) {
  let url;
  try {
    url = new URL(String(value));
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (url.protocol === "https:" && url.port === "" && UPDATE_HOSTS.includes(url.hostname)) return true;
  if (isPackaged !== false) return false;
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (isLoopbackHostname(url.hostname)) return true;
  return Array.isArray(devOrigins) && devOrigins.includes(url.origin);
}

/**
 * fetch() that follows redirects itself, checking every address (the first one too) with isAllowedUrl. Without
 * isAllowedUrl only the given address is accepted, so any redirect is refused. Resolves { response, url } for the
 * first response that is not a redirect; rejects with UpdateDownloadError (host-not-allowed, bad-redirect,
 * too-many-redirects).
 */
async function fetchAllowed(url, { fetchImpl = globalThis.fetch, isAllowedUrl, maxRedirects = MAX_REDIRECTS, ...init } = {}) {
  const start = String(url);
  const allowed = typeof isAllowedUrl === "function" ? isAllowedUrl : (value) => value === start;
  let current = start;
  for (let hop = 0; ; hop += 1) {
    if (!allowed(current)) {
      throw new UpdateDownloadError(
        "host-not-allowed",
        `Updates only come from the app's own update hosts; ${originOnly(current)} is not one of them.`,
      );
    }
    const response = await fetchImpl(current, { ...init, redirect: "manual" });
    if (!REDIRECT_STATUSES.has(response.status)) return { response, url: current };
    const location = response.headers.get("location");
    if (response.body && typeof response.body.cancel === "function") {
      response.body.cancel().catch(() => undefined);
    }
    if (hop >= maxRedirects) {
      throw new UpdateDownloadError("too-many-redirects", "The update server redirected too many times.");
    }
    let next;
    try {
      next = new URL(String(location || ""), current).toString();
    } catch {
      next = null;
    }
    if (!location || !next) throw new UpdateDownloadError("bad-redirect", "The update server sent a redirect without a valid address.");
    current = next;
  }
}

/**
 * Fetches and parses the update manifest: redirects checked like installers, at most maxBytes, given up on after
 * timeoutMs. Resolves the parsed JSON; rejects with UpdateDownloadError (host-not-allowed, http-status, too-large,
 * no-response, bad-json, failed, or a redirect code).
 */
async function fetchManifest({ url, fetchImpl = globalThis.fetch, isAllowedUrl, maxBytes = MAX_MANIFEST_BYTES, timeoutMs = MANIFEST_TIMEOUT_MS }) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const { response } = await fetchAllowed(url, {
      fetchImpl,
      isAllowedUrl,
      cache: "no-store",
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok || !response.body) {
      throw new UpdateDownloadError("http-status", `Update manifest request failed (${response.status}).`);
    }
    const announced = parseContentLength(response.headers.get("content-length"));
    if (announced !== null && announced > maxBytes) {
      throw new UpdateDownloadError("too-large", "The update manifest is larger than expected, so it was not read.");
    }
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.length === 0) continue;
      received += value.length;
      if (received > maxBytes) {
        controller.abort();
        throw new UpdateDownloadError("too-large", "The update manifest is larger than expected, so it was not read.");
      }
      chunks.push(Buffer.from(value));
    }
    try {
      // Windows tools often save JSON with a byte order mark, which JSON.parse rejects.
      return JSON.parse(Buffer.concat(chunks).toString("utf8").replace(/^\uFEFF/, ""));
    } catch {
      throw new UpdateDownloadError("bad-json", "The update manifest is not valid JSON.");
    }
  } catch (error) {
    if (timedOut) throw new UpdateDownloadError("no-response", `The update server did not answer within ${Math.round(timeoutMs / 1000)} seconds.`);
    if (error instanceof UpdateDownloadError) throw error;
    throw new UpdateDownloadError("failed", `Update manifest request failed: ${error && error.message ? error.message : String(error)}`);
  } finally {
    clearTimeout(timer);
  }
}

/** The announced size in bytes, or null when the header is missing or not a plain non-negative integer. */
function parseContentLength(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!/^\d{1,16}$/.test(text)) return null;
  const bytes = Number(text);
  return Number.isSafeInteger(bytes) ? bytes : null;
}

function removeQuietly(filePath) {
  try {
    fs.rmSync(filePath, { force: true });
  } catch {
    // Best effort: a locked partial file is retried on the next download.
  }
}

/** Removes partial downloads (*.download) left in `dir` by an earlier run that was closed mid-download. */
function removeStalePartialDownloads(dir) {
  let removed = 0;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(PARTIAL_SUFFIX)) {
      removeQuietly(path.join(dir, entry.name));
      removed += 1;
    }
  }
  return removed;
}

/**
 * Removes downloaded installers (*.exe) from `dir` except `keepPath`: once an update has been installed (the app
 * starts as the new version) or a newer installer replaced it, the old file is just taking up space. A file that is
 * still in use (the installer that is finishing) cannot be removed and is tried again next time.
 */
function removeOldInstallers(dir, keepPath = null) {
  const keep = keepPath ? path.resolve(keepPath) : null;
  const same = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
  let removed = 0;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".exe")) continue;
    const filePath = path.resolve(dir, entry.name);
    if (keep && same(filePath, keep)) continue;
    try {
      fs.rmSync(filePath, { force: true });
      removed += 1;
    } catch {
      // In use or locked: left for the next start.
    }
  }
  return removed;
}

/**
 * Downloads `url` to `destinationPath`. Bytes go to `${destinationPath}.download` first and are renamed into place
 * only when the whole body arrived. Every address on the way, redirects included, must pass isAllowedUrl (without it,
 * redirects are refused). Resolves { path, bytes }; rejects with UpdateDownloadError (code: http-status, too-large,
 * stalled, no-response, incomplete, failed, or one of fetchAllowed's codes) and leaves no partial file behind.
 */
async function downloadToFile({
  url,
  destinationPath,
  fetchImpl = globalThis.fetch,
  isAllowedUrl,
  maxBytes = MAX_INSTALLER_BYTES,
  stallTimeoutMs = STALL_TIMEOUT_MS,
  responseTimeoutMs = RESPONSE_TIMEOUT_MS,
  onProgress,
}) {
  const tempPath = `${destinationPath}${PARTIAL_SUFFIX}`;
  const controller = new AbortController();
  let timer = null;
  let timeoutError = null;
  const arm = (ms, code, message) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timeoutError = new UpdateDownloadError(code, message);
      controller.abort();
    }, ms);
  };

  let handle = null;
  let finished = false;
  try {
    arm(responseTimeoutMs, "no-response", `The update server did not respond within ${Math.round(responseTimeoutMs / 1000)} seconds.`);
    const { response } = await fetchAllowed(url, { fetchImpl, isAllowedUrl, cache: "no-store", signal: controller.signal });
    if (!response.ok || !response.body) {
      throw new UpdateDownloadError("http-status", `Installer download failed (${response.status}).`);
    }
    const announced = parseContentLength(response.headers.get("content-length"));
    if (announced !== null && announced > maxBytes) {
      throw new UpdateDownloadError("too-large", `The installer is larger than the ${Math.round(maxBytes / 1048576)} MB limit, so it was not downloaded.`);
    }

    // A compressed response announces the compressed size, and fetch hands over the decompressed bytes, so the exact
    // size checks only apply to uncompressed bodies. (A compressed size above the limit was already refused.)
    const encoding = String(response.headers.get("content-encoding") || "identity").trim().toLowerCase();
    const declared = encoding === "identity" ? announced : null;

    handle = fs.openSync(tempPath, "w");
    const reader = response.body.getReader();
    let received = 0;
    while (true) {
      arm(stallTimeoutMs, "stalled", `The download stopped receiving data for ${Math.round(stallTimeoutMs / 1000)} seconds and was cancelled.`);
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.length === 0) continue;
      received += value.length;
      if (received > maxBytes) {
        throw new UpdateDownloadError("too-large", `The installer is larger than the ${Math.round(maxBytes / 1048576)} MB limit; the download was cancelled.`);
      }
      if (declared !== null && received > declared) {
        throw new UpdateDownloadError("incomplete", "The server sent more data than it announced; the download was cancelled.");
      }
      fs.writeSync(handle, value);
      if (typeof onProgress === "function") onProgress(received, declared);
    }
    clearTimeout(timer);
    if (declared !== null && received !== declared) {
      throw new UpdateDownloadError("incomplete", "The download ended before the whole installer arrived.");
    }
    fs.closeSync(handle);
    handle = null;
    fs.renameSync(tempPath, destinationPath);
    finished = true;
    return { path: destinationPath, bytes: received };
  } catch (error) {
    if (timeoutError) throw timeoutError;
    if (error instanceof UpdateDownloadError) throw error;
    throw new UpdateDownloadError("failed", `Installer download failed: ${error && error.message ? error.message : String(error)}`);
  } finally {
    clearTimeout(timer);
    if (!finished) controller.abort();
    if (handle !== null) {
      try {
        fs.closeSync(handle);
      } catch {
        // Already closed.
      }
    }
    if (!finished) removeQuietly(tempPath);
  }
}

module.exports = {
  MAX_INSTALLER_BYTES,
  MAX_MANIFEST_BYTES,
  STALL_TIMEOUT_MS,
  RESPONSE_TIMEOUT_MS,
  MAX_REDIRECTS,
  PARTIAL_SUFFIX,
  UPDATE_HOSTS,
  UpdateDownloadError,
  parseContentLength,
  isAllowedUpdateUrl,
  fetchAllowed,
  fetchManifest,
  removeStalePartialDownloads,
  removeOldInstallers,
  downloadToFile,
};
