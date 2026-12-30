"use strict";

// What reaches the pages: update state, startup health and the What's New window.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const pageState = require("../lib/page-state");
const changelog = require("../lib/changelog-page");

test("the update state handed to a page has no paths or download details", () => {
  const home = "C:\\Users\\Some Person";
  const state = pageState.publicUpdateState(
    { latestVersion: "9.0.0", installerPath: home + "\\a.exe", downloadUrls: ["x"], sha256: "y", lastError: "EPERM, open '" + home + "\\a.exe'" },
    [home],
  );
  assert.deepEqual(Object.keys(state).sort(), ["lastError", "latestVersion"]);
  assert.ok(!state.lastError.includes("Some Person"), state.lastError);
});

test("the startup health handed to a page has no session path", () => {
  const health = pageState.publicStartupHealth({ mode: "web", sessionDataPath: "C:\\Users\\Some Person\\data" });
  assert.deepEqual(health, { mode: "web" });
  const main = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
  assert.ok(!/(return|=>)\s+startupHealth\s*;|=>\s*startupHealth\s*\)/.test(main), "main.js hands startupHealth out unfiltered");
});

test("the What's New page escapes the notes and carries a strict policy", () => {
  const html = changelog.buildChangelogHtml({ version: "<b>", fallbackVersion: "1.0.0", notes: ['<img src=x onerror="a()">'] });
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("&#60;img"));
  assert.ok(html.includes("Version 1.0.0"));
  assert.match(changelog.contentSecurityPolicy(), /^default-src 'none';.*script-src 'sha256-[^']+';/);
  assert.ok(html.includes('http-equiv="Content-Security-Policy"'));
  assert.ok(!/\son\w+=/.test(html.replace(/<li>.*<\/li>/, "")));
});
