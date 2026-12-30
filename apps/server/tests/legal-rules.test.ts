import test from "node:test";
import assert from "node:assert/strict";
import {
  canApply,
  canManageLegal,
  canPublishLegal,
  defaultConsentText,
  findPlaceholders,
  missingSignupAcceptances,
  nextStatus,
  pendingConsents,
  type CurrentRequired,
} from "../src/lib/legal-rules.js";
import { legalPolicyCatalog } from "../src/lib/legal-content.js";
import { readLegalDraft } from "../src/lib/legal-policies.js";

const terms = (overrides: Partial<CurrentRequired> = {}): CurrentRequired => ({
  policyId: "p-terms",
  slug: "terms",
  title: "Terms of Service",
  versionId: "terms-v2",
  version: 2,
  requiresConsent: false,
  consentText: defaultConsentText("Terms of Service", 2),
  ...overrides,
});

test("only drafts can be edited; published and archived history is frozen", () => {
  assert.equal(canApply("edit", "DRAFT"), true);
  for (const status of ["IN_REVIEW", "PUBLISHED", "ARCHIVED"]) assert.equal(canApply("edit", status), false, status);
});

test("publishing requires a review step first", () => {
  assert.equal(canApply("publish", "DRAFT"), false);
  assert.equal(canApply("publish", "IN_REVIEW"), true);
  assert.equal(canApply("publish", "PUBLISHED"), false);
  assert.equal(canApply("publish", "ARCHIVED"), false);
  assert.equal(nextStatus("submit"), "IN_REVIEW");
  assert.equal(nextStatus("return"), "DRAFT");
  assert.equal(nextStatus("publish"), "PUBLISHED");
});

test("restore works from published or archived versions and never changes their status", () => {
  assert.equal(canApply("restore", "ARCHIVED"), true);
  assert.equal(canApply("restore", "PUBLISHED"), true);
  assert.equal(canApply("restore", "DRAFT"), false);
  assert.equal(nextStatus("restore"), null);
});

test("placeholders are found, markdown links are not", () => {
  const found = findPlaceholders("Operated by [Legal Operator Name]. See [our site](https://example.com). Email [Official Support Email].");
  assert.deepEqual(found.sort(), ["[Legal Operator Name]", "[Official Support Email]"]);
  assert.deepEqual(findPlaceholders("Nothing to fill in here."), []);
});

test("every policy in the catalog has a draft text file", () => {
  for (const entry of legalPolicyCatalog) {
    const content = readLegalDraft(entry.slug);
    assert.ok(content && content.length > 500, `missing or empty draft for ${entry.slug}`);
    // Every draft opens with the draft notice, then its title, so no draft can pass for the final text.
    assert.match(content!, /^\*\*DRAFT FOR COUNSEL REVIEW\.[^\n]*\*\*\r?\n\r?\n# \S/, `${entry.slug} starts with the draft notice and then its title`);
  }
});

test("the draft Terms can't be published until the operator details are filled in", () => {
  const found = findPlaceholders(readLegalDraft("terms")!);
  assert.ok(found.length > 0, "the Terms still have placeholders");
  assert.ok(found.some((entry) => /Full Legal Name|Email|Address/i.test(entry)), "operator or contact details are placeholders");
});

test("a user who never accepted must accept the current version", () => {
  assert.deepEqual(pendingConsents([terms()], []).map((p) => p.versionId), ["terms-v2"]);
});

test("a minor update doesn't interrupt someone who accepted an earlier version", () => {
  assert.deepEqual(pendingConsents([terms({ requiresConsent: false })], [{ policyVersionId: "terms-v1", policySlug: "terms" }]), []);
});

test("a material update needs renewed consent, recorded separately", () => {
  const pending = pendingConsents([terms({ requiresConsent: true })], [{ policyVersionId: "terms-v1", policySlug: "terms" }]);
  assert.deepEqual(pending.map((p) => p.versionId), ["terms-v2"]);
  // Once v2 itself is accepted, nothing is pending (v1's record stays as history).
  assert.deepEqual(pendingConsents([terms({ requiresConsent: true })], [{ policyVersionId: "terms-v1", policySlug: "terms" }, { policyVersionId: "terms-v2", policySlug: "terms" }]), []);
});

test("sign-up must accept every required policy by exact version", () => {
  const required = [{ versionId: "terms-v2", slug: "terms" }, { versionId: "privacy-v1", slug: "privacy" }];
  assert.deepEqual(missingSignupAcceptances(required, []), ["terms", "privacy"]);
  assert.deepEqual(missingSignupAcceptances(required, ["terms-v1", "privacy-v1"]), ["terms"], "an outdated version doesn't count");
  assert.deepEqual(missingSignupAcceptances(required, ["terms-v2", "privacy-v1"]), []);
  assert.deepEqual(missingSignupAcceptances([], []), [], "nothing published means nothing to accept");
});

test("legal admin access is decided by role, not by the page", () => {
  assert.equal(canManageLegal({ isAdmin: false, appRole: "USER" }), false);
  assert.equal(canManageLegal({ isAdmin: false, appRole: "MODERATOR" }), false);
  assert.equal(canManageLegal({ isAdmin: false, appRole: "ADMIN" }), true);
  assert.equal(canPublishLegal({ isAdmin: false, appRole: "ADMIN" }), false, "admins draft, owners/executives publish");
  assert.equal(canPublishLegal({ isAdmin: false, appRole: "OWNER" }), true);
  assert.equal(canPublishLegal({ isAdmin: false, appRole: "EXEC" }), true);
});

test("the draft Privacy Policy can't be published until its placeholders are filled", () => {
  const privacySeedContent = readLegalDraft("privacy")!;
  const found = findPlaceholders(privacySeedContent);
  assert.ok(found.length > 0, "the Privacy Policy still has placeholders");
  // Links to other policies are markdown links, not placeholders.
  assert.ok(!found.some((entry) => entry.startsWith("[Terms of Service") || entry.startsWith("[Cookie Policy")));
  assert.ok(privacySeedContent.includes("do not sell"), "states the no-sale commitment");
});

test("number placeholders and long placeholders are found too", () => {
  const long = "[Legal Bases Statement for Users in the EEA, UK or Other Jurisdictions That Require One]";
  assert.deepEqual(findPlaceholders(`Lasts up to [30] days. ${long}`).sort(), [long, "[30]"].sort());
  assert.deepEqual(findPlaceholders("Read [1](/legal/terms) first."), [], "a numbered link isn't a placeholder");
});
