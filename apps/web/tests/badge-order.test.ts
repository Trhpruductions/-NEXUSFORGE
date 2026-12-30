import test from "node:test";
import assert from "node:assert/strict";
import { badgesFromKeys, profileBadgeKeys } from "../src/lib/brand-badges";

test("profile badges merge the API's list with the account's own fields, once each and in order", () => {
  const keys = profileBadgeKeys({
    badges: ["beta-user", "verified-member", "staff", "owner"],
    premium: true,
    premiumTier: "INFINITE",
    isStaff: true,
    isCreator: true,
    ageVerificationLevel: "VERIFIED",
    createdAt: "2026-05-01T00:00:00Z",
  });
  assert.deepEqual(keys, ["infinite", "owner", "staff", "founder", "creator", "age-verified", "verified-member", "beta-user"]);
  assert.equal(badgesFromKeys(keys).length, keys.length);
});

test("nothing is added for a plain new account", () => {
  assert.deepEqual(profileBadgeKeys({ badges: ["member"], premium: false, premiumTier: "NONE", createdAt: "2026-10-01T00:00:00Z" }), ["member"]);
});

test("a paid flag without a named plan adds no plan badge and never the staff-given VIP badge", () => {
  assert.deepEqual(profileBadgeKeys({ badges: ["member"], premium: true, premiumTier: "NONE", createdAt: "2026-10-01T00:00:00Z" }), ["member"]);
});
