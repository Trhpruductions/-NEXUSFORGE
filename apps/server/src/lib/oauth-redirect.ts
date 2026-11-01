/**
 * Where an OAuth app may send people back to after "Allow" or "Cancel": https anywhere, or http only on this
 * computer (for developers testing locally). Anything else (javascript:, data:, custom schemes, plain http on the
 * internet) is refused. The approval page navigates to this address with `window.location`, so a `javascript:`
 * address would run its code on nfgcord.com with the signed-in person's tokens.
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isSafeRedirectUri(value: unknown): boolean {
  if (typeof value !== "string" || value.length > 2048) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  // Credentials in the address and fragments are not allowed in OAuth return addresses (RFC 6749 section 3.1.2).
  if (url.username || url.password || url.hash) return false;
  if (url.protocol === "https:") return true;
  return url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname);
}

export const UNSAFE_REDIRECT_MESSAGE = "Return addresses must start with https:// (http:// is allowed only for localhost while testing) and can't contain a # part.";
