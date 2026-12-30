"use strict";

// The public half of the key that signs desktop-update.json. The app installs an update only when the manifest's
// signature checks out against this key (lib/update-manifest.js), so a changed manifest on the web server, or one
// served by anyone else, can never make the app download and run an installer.
//
// NOT SET YET. While this is null the app refuses every update (and says so in startup.log), and the release build
// refuses to package (build-hooks/before-pack.js). Before the next release the owner must:
//   1. run   node scripts/desktop-update-signing/generate-key.mjs <path OUTSIDE the repo>\nexusforge-update-key.pem
//   2. paste the "public key" line it prints here, as a string, replacing null;
//   3. sign each manifest with scripts/desktop-update-signing/sign-manifest.mjs before publishing it.
// See docs/DESKTOP-UPDATE-SIGNING.md. The private key never goes in this repo or on the web server.
//
// Format: base64 of the Ed25519 public key in SPKI DER form (one line, starts with "MCowBQYDK2VwAyEA").
const UPDATE_SIGNING_PUBLIC_KEY = null;

// Optional, once the installer is code-signed (needs a certificate the owner must buy): the exact certificate subject
// the installer must be signed with, e.g. "CN=Example Ltd, O=Example Ltd, L=City, C=GB". Read it from a signed
// installer with PowerShell: (Get-AuthenticodeSignature .\Setup.exe).SignerCertificate.Subject
// NOTE: the app does not read this value yet, so the Windows signature is not checked even when it is set (the signed
// manifest and its SHA-256 still are).
const INSTALLER_SIGNER_SUBJECT = null;

module.exports = { UPDATE_SIGNING_PUBLIC_KEY, INSTALLER_SIGNER_SUBJECT };
