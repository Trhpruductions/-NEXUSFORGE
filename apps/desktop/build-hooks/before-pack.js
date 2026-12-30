"use strict";

// electron-builder "beforePack" hook (package.json build.beforePack). A packaged app without the update-signing public
// key refuses every update, so packaging fails until lib/update-signing-key.js holds a usable one.

const { parsePublicKey } = require("../lib/update-manifest");
const { UPDATE_SIGNING_PUBLIC_KEY } = require("../lib/update-signing-key");

const HELP = "See docs/DESKTOP-UPDATE-SIGNING.md.";

/** Throws unless `value` is an Ed25519 public key in a form the app can read. */
function checkUpdateSigningKey(value) {
  if (value === null || value === undefined) {
    throw new Error(`Not packaging: UPDATE_SIGNING_PUBLIC_KEY in lib/update-signing-key.js is not set. ${HELP}`);
  }
  if (typeof value !== "string" || !parsePublicKey(value)) {
    throw new Error(`Not packaging: UPDATE_SIGNING_PUBLIC_KEY in lib/update-signing-key.js is not a valid Ed25519 public key. ${HELP}`);
  }
}

async function beforePack() {
  checkUpdateSigningKey(UPDATE_SIGNING_PUBLIC_KEY);
}

exports.default = beforePack;
exports.beforePack = beforePack;
exports.checkUpdateSigningKey = checkUpdateSigningKey;
