import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import net from "node:net";

/**
 * Fetches a web page for a link preview (title, description, site, image), safely.
 *
 * Fetching arbitrary URLs from the server is the classic SSRF hole, so:
 * - only http/https on ports 80/443;
 * - every DNS answer is checked inside the socket's own lookup, so the address we vet is
 *   the address we connect to (no DNS-rebinding window), and private, loopback,
 *   link-local, carrier-NAT, multicast and reserved ranges are refused;
 * - redirects are followed by hand (max 3), each hop re-checked;
 * - hard limits on time and bytes; only HTML for pages, only images for images.
 */

const TIMEOUT_MS = 5000;
const MAX_HTML_BYTES = 512 * 1024;
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const USER_AGENT = "VexoraLinkPreview/1.0 (+link previews for chat)";

// Private, loopback, link-local, carrier-NAT, "this network", documentation, benchmarking, multicast,
// reserved and broadcast IPv4 ranges.
const blockedV4 = new net.BlockList();
for (const [base, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  blockedV4.addSubnet(base, bits, "ipv4");
}

// IPv6 is allow-listed instead: only global unicast (2000::/3) can be public, which already rules out ::/96,
// ::ffff:0:0/96 (handled below), 100::/64, fc00::/7, fe80::/10, fec0::/10 and ff00::/8. Inside it, these
// are not real public hosts: Teredo (hides an IPv4 address), benchmarking, ORCHID and documentation.
const blockedGlobalV6 = new net.BlockList();
for (const [base, bits] of [
  ["2001::", 32], ["2001:2::", 48], ["2001:10::", 28], ["2001:20::", 28], ["2001:db8::", 32], ["3fff::", 20],
] as const) {
  blockedGlobalV6.addSubnet(base, bits, "ipv6");
}

/** The eight 16-bit groups of a valid IPv6 address (zone id dropped, a dotted IPv4 tail folded in); null if malformed. */
function ipv6Groups(address: string): number[] | null {
  let text = address.toLowerCase().replace(/%.*$/, "");
  const dotted = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(text);
  if (dotted) {
    if (!net.isIPv4(dotted[0])) return null;
    const [a, b, c, d] = dotted.slice(1).map(Number);
    text = `${text.slice(0, -dotted[0].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const fill = 8 - head.length - tail.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? fill : 0).fill("0"), ...tail];
  if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  return groups.map((group) => parseInt(group, 16));
}

/**
 * The IPv4 address an IPv6 address stands for, when it is one of the forms that route to (or are translated
 * to) that IPv4 host: IPv4-mapped ::ffff:a.b.c.d, IPv4-translated ::ffff:0:a.b.c.d, NAT64 64:ff9b::a.b.c.d
 * and 6to4 2002:aabb:ccdd::. The URL parser writes [::ffff:127.0.0.1] as [::ffff:7f00:1], so the check
 * has to work on the numbers, not the text.
 */
function embeddedIPv4(groups: number[]): string | null {
  const zero = (from: number, to: number) => groups.slice(from, to).every((group) => group === 0);
  const v4 = (high: number, low: number) => `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
  if (zero(0, 5) && groups[5] === 0xffff) return v4(groups[6], groups[7]);
  if (zero(0, 4) && groups[4] === 0xffff && groups[5] === 0) return v4(groups[6], groups[7]);
  if (groups[0] === 0x64 && groups[1] === 0xff9b && zero(2, 6)) return v4(groups[6], groups[7]);
  if (groups[0] === 0x2002) return v4(groups[1], groups[2]);
  return null;
}

/** True for any address a link preview or developer webhook must never reach. Anything that isn't an IP counts as blocked. */
export function isBlockedAddress(address: string): boolean {
  if (net.isIPv4(address)) return blockedV4.check(address, "ipv4");
  if (!net.isIPv6(address)) return true;
  const groups = ipv6Groups(address);
  if (!groups) return true;
  const inner = embeddedIPv4(groups);
  if (inner) return isBlockedAddress(inner);
  if (groups[0] < 0x2000 || groups[0] > 0x3fff) return true;
  return blockedGlobalV6.check(groups.map((group) => group.toString(16)).join(":"), "ipv6");
}

/**
 * dns.lookup that refuses blocked addresses; used as the socket's own resolver, so the address checked is the one
 * connected to. Node skips the resolver for a literal IP host, which is why checkUrl checks those itself.
 */
export function guardedLookup(hostname: string, options: dns.LookupOptions, callback: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void) {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    const list = (addresses as dns.LookupAddress[]).filter((entry) => !isBlockedAddress(entry.address));
    if (!list.length || list.length !== (addresses as dns.LookupAddress[]).length) {
      return callback(Object.assign(new Error("Blocked address"), { code: "EBLOCKED" }), "", 0);
    }
    if (options.all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
}

export function checkUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== "80" && url.port !== "443") return null;
  // A literal IP in the URL is checked here (the URL parser has already turned 2130706433, 0177.0.0.1 and
  // 0x7f.1 into 127.0.0.1); names are checked at connect time.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isBlockedAddress(host)) return null;
  const name = host.replace(/\.$/, "");
  if (name === "localhost" || name.endsWith(".localhost") || name.endsWith(".local") || name.endsWith(".internal")) return null;
  return url;
}

type FetchResult = { status: number; contentType: string; body: Buffer; finalUrl: string };

function fetchOnce(url: URL, accept: string, maxBytes: number): Promise<FetchResult & { location?: string }> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.request(
      url,
      {
        method: "GET",
        lookup: guardedLookup as unknown as typeof dns.lookup,
        headers: { "User-Agent": USER_AGENT, Accept: accept, "Accept-Language": "en" },
        timeout: TIMEOUT_MS,
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400 && response.headers.location) {
          response.resume();
          resolve({ status, contentType: "", body: Buffer.alloc(0), finalUrl: url.toString(), location: response.headers.location });
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            // Pages: keep what we have (the <head> is near the top). Images: give up.
            if (accept.startsWith("image")) {
              request.destroy(new Error("Too large"));
              return;
            }
            chunks.push(chunk.subarray(0, Math.max(0, chunk.length - (size - maxBytes))));
            request.destroy();
            resolve({ status, contentType: String(response.headers["content-type"] ?? ""), body: Buffer.concat(chunks), finalUrl: url.toString() });
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => resolve({ status, contentType: String(response.headers["content-type"] ?? ""), body: Buffer.concat(chunks), finalUrl: url.toString() }));
        response.on("error", reject);
      },
    );
    request.on("timeout", () => request.destroy(new Error("Timed out")));
    request.on("error", reject);
    request.end();
  });
}

export async function safeFetch(raw: string, accept: string, maxBytes: number): Promise<FetchResult | null> {
  let url = checkUrl(raw);
  for (let hop = 0; url && hop <= MAX_REDIRECTS; hop += 1) {
    const result = await fetchOnce(url, accept, maxBytes).catch(() => null);
    if (!result) return null;
    if (result.location) {
      url = checkUrl(new URL(result.location, url).toString());
      continue;
    }
    return result.status >= 200 && result.status < 300 ? result : null;
  }
  return null;
}

// --- parsing -----------------------------------------------------------------

export type LinkPreview = { url: string; siteName: string | null; title: string | null; description: string | null; image: string | null; color: string | null };

function decodeEntities(text: string) {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function clean(text: string | undefined | null, max: number) {
  if (!text) return null;
  const value = decodeEntities(text).replace(/\s+/g, " ").trim();
  return value ? value.slice(0, max) : null;
}

export function parsePreview(html: string, pageUrl: string): LinkPreview {
  const head = html.slice(0, 200_000);
  const meta: Record<string, string> = {};
  for (const match of head.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = match[0];
    const key = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1];
    if (key && content !== undefined && !(key in meta)) meta[key] = content;
  }
  const title = meta["og:title"] ?? meta["twitter:title"] ?? /<title[^>]*>([^<]*)<\/title>/i.exec(head)?.[1];
  const description = meta["og:description"] ?? meta["twitter:description"] ?? meta["description"];
  let image: string | null = meta["og:image:secure_url"] ?? meta["og:image"] ?? meta["twitter:image"] ?? meta["twitter:image:src"] ?? null;
  if (image) {
    try {
      image = new URL(decodeEntities(image), pageUrl).toString();
      if (!checkUrl(image)) image = null;
    } catch {
      image = null;
    }
  }
  const color = /^#[0-9a-f]{6}$/i.test(meta["theme-color"] ?? "") ? meta["theme-color"] : null;
  return {
    url: pageUrl,
    siteName: clean(meta["og:site_name"], 80) ?? new URL(pageUrl).hostname.replace(/^www\./, ""),
    title: clean(title, 200),
    description: clean(description, 350),
    image,
    color,
  };
}

// --- cache ---------------------------------------------------------------------

const cache = new Map<string, { at: number; value: LinkPreview | null }>();
const TTL_MS = 6 * 60 * 60_000;
const MAX_ENTRIES = 1000;

export async function getLinkPreview(raw: string): Promise<LinkPreview | null> {
  const key = raw.trim();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const result = await safeFetch(key, "text/html,application/xhtml+xml", MAX_HTML_BYTES);
  let value: LinkPreview | null = null;
  if (result && /text\/html|application\/xhtml/i.test(result.contentType)) {
    value = parsePreview(result.body.toString("utf8"), result.finalUrl);
    if (!value.title && !value.description) value = null;
  }
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), value });
  return value;
}

/**
 * POST JSON to an outside URL with the same protections as safeFetch (public addresses
 * only, checked at connect time; http/https on 80/443), no redirects, a time limit and a
 * capped response. Used for developer webhooks, whose URL any developer can choose.
 */
export function safePostJson(raw: string, body: string, headers: Record<string, string>, timeoutMs = 5000): Promise<{ status: number; text: string } | null> {
  const url = checkUrl(raw);
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.request(
      url,
      {
        method: "POST",
        lookup: guardedLookup as unknown as typeof dns.lookup,
        headers: { "User-Agent": "VexoraWebhooks/1.0", "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body), ...headers },
        timeout: timeoutMs,
      },
      (response) => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size <= 4096) chunks.push(chunk);
        });
        response.on("end", () => resolve({ status: response.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8").slice(0, 4096) }));
        response.on("error", () => resolve(null));
      },
    );
    request.on("timeout", () => request.destroy(new Error("Timed out")));
    request.on("error", () => resolve(null));
    request.end(body);
  });
}
