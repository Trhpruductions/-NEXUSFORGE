// Creates the Ed25519 key pair that signs desktop-update.json. Run once, by the owner.
//   node scripts/desktop-update-signing/generate-key.mjs <path outside the repo>\nexusforge-update-key.pem
// The private key is written to that file only (never printed, never overwritten). The public key is printed to paste
// into apps/desktop/lib/update-signing-key.js. See docs/DESKTOP-UPDATE-SIGNING.md.

import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { publicKeyToBase64, keyIdOf } = require("../../apps/desktop/lib/update-manifest.js");

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Whether filePath is root or somewhere under it (a path on another drive is not). */
export function isInside(root, filePath, pathApi = path) {
  const relative = pathApi.relative(root, filePath);
  return !(relative === ".." || relative.startsWith(`..${pathApi.sep}`) || pathApi.isAbsolute(relative));
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function main(args) {
  const [target, ...extra] = args;
  if (!target || extra.length) fail("Usage: node scripts/desktop-update-signing/generate-key.mjs <private key file>");

  const keyPath = path.resolve(target);
  if (isInside(repoRoot, keyPath)) fail("Choose a path outside the repository: the private key must never be committed.");

  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  try {
    // "wx" fails when the file already exists, so an existing key is never overwritten.
    fs.writeFileSync(keyPath, privateKey.export({ format: "pem", type: "pkcs8" }), { flag: "wx", mode: 0o600 });
  } catch (error) {
    fail(error.code === "EEXIST" ? `Not overwriting ${keyPath}: it already exists.` : `Could not write the key: ${error.message}`);
  }

  console.log(`Private key written to ${keyPath}. Keep it offline and backed up.`);
  console.log(`public key: ${publicKeyToBase64(publicKey)}`);
  console.log(`keyId:      ${keyIdOf(publicKey)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
