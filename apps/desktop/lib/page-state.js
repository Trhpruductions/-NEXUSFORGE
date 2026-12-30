"use strict";

// What the pages (the website and the splash) are told about the desktop app's state. No Electron here, so it can be
// tested directly. Pages get the fields they show and nothing else: no file paths (the installer's location, the
// profile folder) and no download details. A Windows path usually holds the user's account name, and the website has
// no use for it. Error texts can quote a path (Node's file errors do), so paths inside them are replaced as well.

/** The update-state fields a page may see. */
const PUBLIC_UPDATE_FIELDS = Object.freeze([
  "checking",
  "available",
  "forceRequired",
  "downloading",
  "downloaded",
  "downloadedVersion",
  "downloadPercent",
  "currentVersion",
  "latestVersion",
  "notes",
  "remindLaterUntil",
  "lastCheckedAt",
  "lastError",
  "updatePromptPending",
]);

const PATH_PLACEHOLDER = "[local path]";

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * `text` with local file paths replaced by a placeholder: first the folders listed in knownPaths (the profile and
 * home folders, matched without case), then anything else that looks like a path (quoted absolute paths, drive-letter
 * and UNC paths, and home folders on macOS and Linux). Anything that is not a string is returned unchanged.
 */
function redactLocalPaths(text, knownPaths = []) {
  if (typeof text !== "string") return text;
  let result = text;
  const known = (Array.isArray(knownPaths) ? knownPaths : [])
    .filter((value) => typeof value === "string" && value.length >= 3)
    .sort((a, b) => b.length - a.length);
  for (const folder of known) {
    for (const form of new Set([folder, folder.replace(/\\/g, "/"), folder.replace(/\//g, "\\")])) {
      result = result.replace(new RegExp(escapeRegExp(form), "gi"), PATH_PLACEHOLDER);
    }
  }
  return result
    .replace(/'(?:[A-Za-z]:[\\/]|\\\\|\/)[^']*'/g, `'${PATH_PLACEHOLDER}'`)
    .replace(/"(?:[A-Za-z]:[\\/]|\\\\|\/)[^"]*"/g, `"${PATH_PLACEHOLDER}"`)
    .replace(/\b[A-Za-z]:[\\/][^\s'"]*/g, PATH_PLACEHOLDER)
    .replace(/\\\\[^\s'"\\]+\\[^\s'"]*/g, PATH_PLACEHOLDER)
    .replace(/(^|[\s(=])\/(?:Users|home|private|var|tmp)\/[^\s'"]*/g, `$1${PATH_PLACEHOLDER}`);
}

/** A copy of the update state that is safe to hand to a page. knownPaths: see redactLocalPaths. */
function publicUpdateState(state, knownPaths = []) {
  const source = state && typeof state === "object" ? state : {};
  const result = {};
  for (const field of PUBLIC_UPDATE_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(source, field)) continue;
    const value = source[field];
    if (field === "lastError") {
      result.lastError = redactLocalPaths(value, knownPaths);
    } else if (field === "notes") {
      result.notes = Array.isArray(value) ? value.filter((note) => typeof note === "string") : [];
    } else {
      result[field] = value;
    }
  }
  return result;
}

/** The startup-health fields a page may see; the session folder's path is not one of them. */
const PUBLIC_HEALTH_FIELDS = Object.freeze([
  "mode",
  "storageResetAttempted",
  "storageResetSuccess",
  "message",
  "lastMaintenanceAction",
  "maintenanceHistory",
  "timestamp",
]);

/** A copy of the startup health that is safe to hand to a page. */
function publicStartupHealth(health) {
  const source = health && typeof health === "object" ? health : {};
  const result = {};
  for (const field of PUBLIC_HEALTH_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(source, field)) result[field] = source[field];
  }
  return result;
}

module.exports = { PUBLIC_UPDATE_FIELDS, PATH_PLACEHOLDER, redactLocalPaths, publicUpdateState, publicStartupHealth };
