/**
 * The free-form details someone attaches to their activity ("Playing ...": game art, party size, timestamps).
 * It is stored on the user row and sent along with their profile, and any JSON was accepted, up to the 10 MB
 * request limit, nested as deep as a client liked.
 */

import { isOwnUploadUrl } from "./storage.js";

/** Largest activity details, as JSON (bytes). */
export const ACTIVITY_METADATA_MAX_BYTES = 4 * 1024;

/** Deepest nesting of objects and arrays (the outer object counts as 1). */
export const ACTIVITY_METADATA_MAX_DEPTH = 4;

function depthOf(value: unknown, limit: number, depth = 0): number {
  if (value === null || typeof value !== "object") return depth;
  const here = depth + 1;
  // Stop walking once past the limit: the answer is already "too deep".
  if (here > limit) return here;
  let deepest = here;
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    deepest = Math.max(deepest, depthOf(child, limit, here));
    if (deepest > limit) break;
  }
  return deepest;
}

/** Why these activity details can't be saved, or null when they can. Absent (undefined or null) is fine. */
export function activityMetadataProblem(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (depthOf(value, ACTIVITY_METADATA_MAX_DEPTH) > ACTIVITY_METADATA_MAX_DEPTH) {
    return `Activity details can be nested at most ${ACTIVITY_METADATA_MAX_DEPTH} levels deep.`;
  }
  let json: string | undefined;
  try {
    json = JSON.stringify(value);
  } catch {
    return "Activity details must be plain JSON.";
  }
  if (json === undefined) return "Activity details must be plain JSON.";
  if (Buffer.byteLength(json, "utf8") > ACTIVITY_METADATA_MAX_BYTES) {
    return `Activity details can be at most ${ACTIVITY_METADATA_MAX_BYTES / 1024} KB.`;
  }
  if (outsideLinks(value).length) return "Activity images must be uploaded to Nexus Forge.";
  return null;
}

/** Schemes a viewer's app would fetch or open. "Party: 2/4" parses as a "party:" URL and is just text. */
const LINK_SCHEMES = new Set(["http:", "https:", "data:", "javascript:", "vbscript:", "blob:", "file:", "ftp:", "ws:", "wss:"]);
/** Stands in for the viewer's page, so a relative path ("art.png") isn't treated as a link elsewhere. */
const HERE = "https://here.invalid/";

/**
 * True for text a browser would treat as a link to somewhere other than our own uploads. Parsed the way a browser
 * parses it, so tricks like a leading control character, a tab inside "ht\ttps", or "\\\\host" are caught too.
 */
function isOutsideLink(text: string): boolean {
  let url: URL;
  try {
    url = new URL(text, HERE);
  } catch {
    return false;
  }
  if (!LINK_SCHEMES.has(url.protocol)) return false;
  if (url.origin === new URL(HERE).origin) return false;
  return !isOwnUploadUrl(url.href);
}

/**
 * Links in the details that don't point at our own uploads. Showing someone's activity must not make every viewer's
 * app load a picture from a server the poster controls (that would reveal viewers' addresses to it).
 */
export function outsideLinks(value: unknown): string[] {
  const found: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === "string") {
      if (isOutsideLink(node)) found.push(node);
    } else if (node && typeof node === "object") {
      for (const child of Array.isArray(node) ? node : Object.values(node)) walk(child);
    }
  };
  walk(value);
  return found;
}
