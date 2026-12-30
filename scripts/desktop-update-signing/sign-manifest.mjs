// Signs a desktop-update.json in place with the private key from generate-key.mjs.
//   node scripts/desktop-update-signing/sign-manifest.mjs <desktop-update.json> <private key file> [--days <1-365>]
// The signature expires after --days (default 90); the app refuses the manifest from then on.
// Sign the final file: any later change to a value makes the app refuse it. See docs/DESKTOP-UPDATE-SIGNING.md.

import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
// The app's own code, so the tool and the app always agree on what is signed.
const { signManifest } = require("../../apps/desktop/lib/update-manifest.js");

export const DEFAULT_DAYS = 90;
export const MAX_DAYS = 365;

/**
 * The signed manifest as file text, with "expires" set `days` from now (any old date is replaced). manifestText: JSON
 * (a byte order mark is allowed); privateKey: a KeyObject.
 */
export function signManifestText(manifestText, privateKey, { days = DEFAULT_DAYS, now = Date.now() } = {}) {
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
    throw new RangeError(`--days must be a whole number from 1 to ${MAX_DAYS}`);
  }
  const manifest = JSON.parse(manifestText.replace(/^\uFEFF/, ""));
  manifest.expires = new Date(now + days * 24 * 60 * 60 * 1000).toISOString();
  return `${JSON.stringify(signManifest(manifest, privateKey), null, 2)}\n`;
}

function main(args) {
  const [manifestPath, keyPath, flag, value] = args;
  if (!(args.length === 2 || (args.length === 4 && flag === "--days" && /^\d+$/.test(value)))) {
    console.error("Usage: node scripts/desktop-update-signing/sign-manifest.mjs <manifest.json> <private key file> [--days <1-365>]");
    process.exit(1);
  }
  const days = value === undefined ? DEFAULT_DAYS : Number(value);
  const privateKey = crypto.createPrivateKey(fs.readFileSync(keyPath));
  const signed = signManifestText(fs.readFileSync(manifestPath, "utf8"), privateKey, { days });
  fs.writeFileSync(manifestPath, signed, "utf8");
  const { signature, expires } = JSON.parse(signed);
  console.log(`Signed ${manifestPath} (keyId ${signature.keyId}). Sign it again before ${expires}.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
