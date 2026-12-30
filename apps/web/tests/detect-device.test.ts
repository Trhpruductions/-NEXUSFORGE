import assert from "node:assert/strict";
import { test } from "node:test";
import { detectDevice } from "../src/lib/detect-device";

const safariMac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";

test("Windows Chrome is windows, even with a touch screen", () => {
  const userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  assert.equal(detectDevice({ userAgent, platform: "Win32", maxTouchPoints: 0 }), "windows");
  assert.equal(detectDevice({ userAgent, platform: "Win32", maxTouchPoints: 10 }), "windows");
});

test("macOS Safari is mac", () => {
  assert.equal(detectDevice({ userAgent: safariMac, platform: "MacIntel", maxTouchPoints: 0 }), "mac");
});

test("iPadOS, which calls itself a Mac but has touch, is phone", () => {
  assert.equal(detectDevice({ userAgent: safariMac, platform: "MacIntel", maxTouchPoints: 5 }), "phone");
});

test("iPhone is phone", () => {
  const userAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
  assert.equal(detectDevice({ userAgent, platform: "iPhone", maxTouchPoints: 5 }), "phone");
});

test("Android is phone", () => {
  const userAgent = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  assert.equal(detectDevice({ userAgent, platform: "Linux armv8l", maxTouchPoints: 5 }), "phone");
});

test("Xbox Edge is xbox, not windows", () => {
  const userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
  assert.equal(detectDevice({ userAgent, platform: "Win32", maxTouchPoints: 0 }), "xbox");
});

test("desktop Linux is other", () => {
  const userAgent = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  assert.equal(detectDevice({ userAgent, platform: "Linux x86_64", maxTouchPoints: 0 }), "other");
});
