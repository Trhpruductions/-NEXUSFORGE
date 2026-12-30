// Checks that a desktop-update.json is signed with the key built into the app, as the app will check it.
//   node scripts/desktop-update-signing/verify-manifest.mjs <desktop-update.json>
// Exit code 1 when it is not. While no key is built in yet it only warns. The release scripts run this.

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { verifyManifestSignature } = require("../../apps/desktop/lib/update-manifest.js");
const { UPDATE_SIGNING_PUBLIC_KEY } = require("../../apps/desktop/lib/update-signing-key.js");

/** { ok, message } for the manifest file's text. publicKey: the built-in key, or null while there is none. */
export function checkManifestText(manifestText, publicKey, { now } = {}) {
  if (publicKey === null || publicKey === undefined) {
    return { ok: true, message: "WARNING: no update-signing key is built in yet, so the manifest signature was NOT checked." };
  }
  let manifest;
  try {
    manifest = JSON.parse(manifestText.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, message: "The manifest is not valid JSON." };
  }
  const result = verifyManifestSignature(manifest, { publicKey, now });
  if (!result.ok) return { ok: false, message: `${result.reason} Sign it with sign-manifest.mjs before publishing.` };
  return { ok: true, message: `Manifest signature is valid until ${manifest.expires}.` };
}

function main(args) {
  if (args.length !== 1) {
    console.error("Usage: node scripts/desktop-update-signing/verify-manifest.mjs <manifest.json>");
    process.exit(1);
  }
  const { ok, message } = checkManifestText(fs.readFileSync(args[0], "utf8"), UPDATE_SIGNING_PUBLIC_KEY);
  console.log(`[verify-manifest] ${args[0]}: ${message}`);
  if (!ok) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
