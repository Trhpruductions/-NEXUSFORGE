import { test } from "node:test";
import assert from "node:assert/strict";
import { isTemporaryRefusal, isTokenRefusal } from "../src/lib/socket";

test("an expired or invalid token refusal triggers a fresh token and a reconnect", () => {
  assert.equal(isTokenRefusal("Invalid token"), true);
  assert.equal(isTokenRefusal("Unauthorized"), true);
  // A sign-in ended on the server: the refresh then fails and the tab signs out.
  assert.equal(isTokenRefusal("Session ended"), true);
});

test("the server being unable to check the sign-in is retried, not treated as a sign-out", () => {
  assert.equal(isTemporaryRefusal("Try again"), true);
  assert.equal(isTokenRefusal("Try again"), false);
  assert.equal(isTemporaryRefusal("Session ended"), false);
});

test("other connection problems are left to socket.io's own retries or their own handling", () => {
  assert.equal(isTokenRefusal("Account suspended"), false);
  assert.equal(isTokenRefusal("App tokens can't connect here"), false);
  assert.equal(isTokenRefusal("websocket error"), false);
  assert.equal(isTokenRefusal("timeout"), false);
});
