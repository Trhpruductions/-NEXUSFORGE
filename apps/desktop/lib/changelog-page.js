"use strict";

// The "What's New" window's page, built from the update manifest's version and notes. No Electron here, so it can be
// tested directly. The text comes from the network, so it is escaped as text everywhere, the version must be x.y.z,
// and the page carries a Content Security Policy that allows its own style and its one Close-button script only
// (by hash): nothing from the network, no other scripts, no forms, no frames.

const crypto = require("node:crypto");

const VERSION = /^\d+\.\d+\.\d+$/;
const DEFAULT_NOTES = Object.freeze(["Performance optimizations", "Stability improvements", "Quality-of-life updates"]);
const CLOSE_SCRIPT = 'document.getElementById("close").addEventListener("click",function(){window.close()});';

/** Text made safe to place in HTML, inside elements or attribute values. */
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"'`]/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** The version to show: `version` when it is x.y.z, else `fallback` when that is, else null. */
function displayVersion(version, fallback) {
  for (const candidate of [version, fallback]) {
    const text = typeof candidate === "string" ? candidate.trim() : "";
    if (VERSION.test(text)) return text;
  }
  return null;
}

function contentSecurityPolicy() {
  const scriptHash = crypto.createHash("sha256").update(CLOSE_SCRIPT, "utf8").digest("base64");
  return [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    `script-src 'sha256-${scriptHash}'`,
    "img-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** The full HTML document. notes: strings (the manifest's notes); version / fallbackVersion: see displayVersion. */
function buildChangelogHtml({ version, fallbackVersion, notes } = {}) {
  const items = (Array.isArray(notes) ? notes : []).filter((note) => typeof note === "string" && note.trim());
  const list = (items.length ? items : DEFAULT_NOTES).map((note) => `<li>${escapeHtml(note.trim())}</li>`).join("");
  const shown = displayVersion(version, fallbackVersion);
  const chip = shown ? `<span class="version-chip">Version ${escapeHtml(shown)}</span>` : "";
  return `<!doctype html><html><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${escapeHtml(contentSecurityPolicy())}">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>What's New</title>
  <style>
  :root{color-scheme:dark;--text:#e6edf7;--muted:#9fb3cc;--line:rgba(125,211,252,.24);--panel:rgba(13,20,36,.76);--accent:#f97316;--accent-strong:#fb923c}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;padding:24px;background:radial-gradient(circle at 12% 14%,rgba(249,115,22,.24),transparent 31%),radial-gradient(circle at 84% 16%,rgba(125,211,252,.2),transparent 35%),linear-gradient(145deg,#0b1220 0%,#131c2f 52%,#1f1234 100%);color:var(--text);font-family:Bahnschrift,"Segoe UI Variable","Trebuchet MS",sans-serif;display:grid;place-items:center}
  .panel{width:min(760px,100%);border:1px solid var(--line);border-radius:22px;background:linear-gradient(180deg,rgba(15,23,42,.86),rgba(15,23,42,.7)),var(--panel);padding:22px;box-shadow:0 24px 62px rgba(5,9,18,.56),inset 0 1px 0 rgba(255,255,255,.08)}
  .eyebrow{margin:0;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#7dd3fc}
  h1{margin:10px 0 8px;font-size:34px;line-height:.95;letter-spacing:-.02em}
  .meta{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
  .version-chip{padding:8px 12px;border-radius:999px;background:rgba(15,23,42,.7);border:1px solid rgba(148,163,184,.2);font-size:12px;color:#d8e5f7}
  .subtitle{margin:0;color:var(--muted);line-height:1.55}
  ul{margin:16px 0 0;padding-left:20px;display:grid;gap:10px}
  li{padding:10px 12px;border:1px solid rgba(148,163,184,.22);border-radius:10px;background:rgba(2,6,23,.52);overflow-wrap:anywhere}
  .footer{margin-top:18px;display:flex;justify-content:flex-end}
  .close-btn{border:0;border-radius:11px;padding:10px 14px;background:linear-gradient(135deg,var(--accent),var(--accent-strong));color:#1b1207;font-weight:700;cursor:pointer}
  .close-btn:hover{filter:saturate(1.07)}
  </style></head>
  <body><main class="panel"><p class="eyebrow">Nexus Forge Gaming Desktop Update</p><h1>What is New</h1>
  <div class="meta"><p class="subtitle">Review the latest desktop improvements before you continue.</p>${chip}</div>
  <ul>${list}</ul><div class="footer"><button id="close" class="close-btn" type="button">Close</button></div></main>
  <script>${CLOSE_SCRIPT}</script></body></html>`;
}

/** A data: address for the page. */
function changelogPageUrl(options) {
  return `data:text/html;charset=utf-8,${encodeURIComponent(buildChangelogHtml(options))}`;
}

module.exports = { VERSION, CLOSE_SCRIPT, escapeHtml, displayVersion, contentSecurityPolicy, buildChangelogHtml, changelogPageUrl };
