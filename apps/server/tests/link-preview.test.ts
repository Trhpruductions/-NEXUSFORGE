import test from "node:test";
import assert from "node:assert/strict";
import { checkUrl, guardedLookup, isBlockedAddress, parsePreview } from "../src/lib/link-preview.js";

test("private, loopback and reserved addresses are blocked", () => {
  for (const address of ["127.0.0.1", "10.1.2.3", "172.16.0.5", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "224.0.0.1"]) {
    assert.equal(isBlockedAddress(address), true, address);
  }
  for (const address of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) assert.equal(isBlockedAddress(address), false, address);
});

// The URL parser writes [::ffff:127.0.0.1] as [::ffff:7f00:1]; that hex form, the IPv4-compatible ::/96 range and the
// prefixes that carry an IPv4 address inside (NAT64, 6to4) used to get through, and a literal IP never reaches the
// connect-time DNS check, so this list is the only thing between a webhook URL and this machine.
test("IPv6 spellings of private IPv4 addresses are blocked", () => {
  const blocked = [
    // IPv4-mapped, hex and dotted, short and long, any case
    "::ffff:7f00:1", "::ffff:c0a8:101", "::ffff:a00:1", "::ffff:a9fe:a9fe", "::ffff:6440:1", "::ffff:0:0",
    "0:0:0:0:0:ffff:7f00:1", "0000:0000:0000:0000:0000:ffff:7f00:0001", "::ffff:127.0.0.1", "::FFFF:7F00:1",
    "::ffff:192.168.1.1", "::ffff:ac10:5",
    // IPv4-translated (::ffff:0:a.b.c.d)
    "::ffff:0:7f00:1", "::ffff:0:10.0.0.1",
    // IPv4-compatible ::/96 (deprecated) including :: and ::1
    "::", "::1", "0:0:0:0:0:0:0:1", "::7f00:1", "::127.0.0.1", "::a00:1", "::808:808",
    // NAT64 and 6to4 wrapping a private address, local-use NAT64
    "64:ff9b::7f00:1", "64:ff9b::10.0.0.1", "64:ff9b::a9fe:a9fe", "64:ff9b:1::1", "2002:7f00:1::", "2002:c0a8:101::1", "2002:a00:1:1::5",
    // Teredo, documentation, discard, benchmarking
    "2001:0:4136:e378:8000:63bf:3fff:fdd2", "2001:db8::1", "3fff::1", "100::1", "2001:2::1",
    // link-local (with a zone), site-local, unique local, multicast
    "fe80::1", "FE80::1", "fe80::1%eth0", "febf:ffff::1", "fec0::1", "fc00::1", "fd12:3456:789a::1", "ff02::1", "ff0e::1",
  ];
  for (const address of blocked) assert.equal(isBlockedAddress(address), true, address);
});

test("every special-purpose IPv4 range is blocked, its neighbours are not", () => {
  const blocked = [
    "0.0.0.0", "0.1.2.3", "10.255.255.255", "100.64.0.0", "100.127.255.255", "127.0.0.1", "127.255.255.254", "169.254.0.1",
    "172.16.0.1", "172.31.255.255", "192.0.0.170", "192.0.2.1", "192.168.255.255", "198.18.0.1", "198.19.255.255",
    "198.51.100.7", "203.0.113.9", "224.0.0.251", "239.255.255.250", "240.0.0.1", "255.255.255.255",
  ];
  for (const address of blocked) assert.equal(isBlockedAddress(address), true, address);
  const allowed = ["8.8.8.8", "1.1.1.1", "100.63.255.255", "100.128.0.1", "172.15.255.255", "172.32.0.1", "192.169.0.1", "223.255.255.254"];
  for (const address of allowed) assert.equal(isBlockedAddress(address), false, address);
});

test("public IPv6 addresses, including ones wrapping a public IPv4, are allowed", () => {
  for (const address of ["2606:4700:4700::1111", "2a00:1450:4001:80b::200e", "::ffff:808:808", "::ffff:8.8.8.8", "64:ff9b::808:808", "2002:808:808::1"]) {
    assert.equal(isBlockedAddress(address), false, address);
  }
});

test("anything that isn't an IP address counts as blocked", () => {
  for (const value of ["", "example.com", "127.0.0.1.nip.io", "::ffff:999.0.0.1", "1:2:3:4:5:6:7:8:9"]) assert.equal(isBlockedAddress(value), true, value);
});

test("literal IP hosts are refused in every spelling the URL parser accepts", () => {
  const refused = [
    "http://[::ffff:127.0.0.1]/", "http://[::ffff:7f00:1]/", "http://[::ffff:c0a8:101]/", "http://[0:0:0:0:0:ffff:a9fe:a9fe]/latest/meta-data",
    "http://[::127.0.0.1]/", "http://[::7f00:1]/", "http://[::]/", "http://[64:ff9b::7f00:1]/", "http://[2002:7f00:1::]/", "http://[fd00::1]:80/",
    "http://2130706433/", "http://0177.0.0.1/", "http://0x7f.1/", "http://0x7f000001/", "http://017700000001/", "http://127.1/",
    "http://127.0.0.1./", "http://0/", "https://[::ffff:a00:1]:443/", "http://localhost./", "http://LOCALHOST/", "http://api.localhost./",
  ];
  for (const raw of refused) assert.equal(checkUrl(raw), null, raw);
  assert.ok(checkUrl("https://[::ffff:808:808]/"));
  assert.ok(checkUrl("https://8.8.8.8/"));
});

/** Runs the socket's own resolver the way http.request does (one address). */
function resolveLikeAConnect(hostname: string, all = false) {
  return new Promise<{ error: NodeJS.ErrnoException | null; address: unknown }>((resolve) => {
    guardedLookup(hostname, { all }, (error, address) => resolve({ error, address }));
  });
}

test("the connect-time resolver refuses names and addresses that land on this machine", async () => {
  // Answered from the hosts file and the address parser, no network needed.
  for (const hostname of ["localhost", "127.0.0.1", "::1", "::ffff:7f00:1", "::ffff:c0a8:101"]) {
    for (const all of [false, true]) {
      const { error } = await resolveLikeAConnect(hostname, all);
      assert.equal(error?.code, "EBLOCKED", `${hostname} (all: ${all})`);
    }
  }
  const allowed = await resolveLikeAConnect("8.8.8.8");
  assert.equal(allowed.error, null);
  assert.equal(allowed.address, "8.8.8.8");
});

test("only plain http(s) URLs on standard ports pass", () => {
  assert.ok(checkUrl("https://example.com/page"));
  assert.equal(checkUrl("ftp://example.com"), null);
  assert.equal(checkUrl("file:///etc/passwd"), null);
  assert.equal(checkUrl("http://127.0.0.1/admin"), null);
  assert.equal(checkUrl("http://[::1]/"), null);
  assert.equal(checkUrl("http://localhost:4001/api"), null);
  assert.equal(checkUrl("https://example.com:8443/"), null);
  assert.equal(checkUrl("https://user:pass@example.com/"), null);
  assert.equal(checkUrl("http://169.254.169.254/latest/meta-data"), null);
});

test("Open Graph tags are read, decoded and trimmed", () => {
  const html = `<html><head><title>Fallback</title>
    <meta property="og:title" content="Raid &amp; Chill">
    <meta property="og:description" content="Join   the squad">
    <meta property="og:site_name" content="Example">
    <meta property="og:image" content="/cover.png">
    <meta name="theme-color" content="#22d3ee"></head></html>`;
  const preview = parsePreview(html, "https://example.com/events/1");
  assert.equal(preview.title, "Raid & Chill");
  assert.equal(preview.description, "Join the squad");
  assert.equal(preview.siteName, "Example");
  assert.equal(preview.image, "https://example.com/cover.png");
  assert.equal(preview.color, "#22d3ee");
});

test("an image pointing at a private address is dropped", () => {
  const preview = parsePreview(`<meta property="og:title" content="x"><meta property="og:image" content="http://10.0.0.5/secret.png">`, "https://example.com/");
  assert.equal(preview.image, null);
});
