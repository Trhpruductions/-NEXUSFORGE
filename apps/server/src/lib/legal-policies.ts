import fs from "node:fs";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";
import { defaultConsentText, pendingConsents, type CurrentRequired } from "./legal-rules.js";
import { legalPolicyCatalog } from "./legal-content.js";

/**
 * The draft texts live as Markdown files in apps/server/legal (one per policy). Each revision is loaded once into
 * the database as a version "in review"; after that the text is managed from the Legal admin page. Nothing here
 * ever publishes: publishing stays a manual owner action, and the publish button refuses while [placeholders]
 * remain.
 */
export const LEGAL_DRAFT_FILES: Record<string, string> = {
  terms: "terms-of-service.md",
  privacy: "privacy-policy.md",
  eula: "eula.md",
  "acceptable-use": "acceptable-use-policy.md",
  "community-rules": "community-rules.md",
  refunds: "refund-policy.md",
  cookies: "cookie-policy.md",
  ip: "ip-policy.md",
  moderation: "moderation-policy.md",
  appeals: "appeals-policy.md",
  "virtual-currency": "virtual-currency-terms.md",
};

/** Bump when the files in apps/server/legal change, so the new text is loaded for review once. */
export const LEGAL_DRAFT_REVISION = "2026-12-29";
const DRAFT_SUMMARY =
  "Draft revised on 29 December 2026 against what the app actually does (see docs/legal/texas/README.md for the open legal questions). Fill in every [placeholder], resolve the [VERIFY] and [OWNER DECISION] notes, and have counsel review it before publishing.";

const LEGAL_DIR = new URL("../../legal/", import.meta.url);

export function readLegalDraft(slug: string): string | null {
  const file = LEGAL_DRAFT_FILES[slug];
  if (!file) return null;
  try {
    return fs.readFileSync(new URL(file, LEGAL_DIR), "utf8").replace(/\r\n/g, "\n").trim();
  } catch {
    return null;
  }
}

const SYSTEM_ACTOR = "system";

/**
 * Makes sure every catalog policy exists and loads the current draft revision for review once per policy:
 * - no versions yet, or an open draft that the system created: the draft is replaced by a new version (older
 *   system drafts are archived, so their text stays in the history);
 * - a draft someone on the team is working on: left alone, and the skip is recorded in the legal audit log;
 * - published versions are never touched. A new draft sits next to them until someone publishes it.
 */
export async function ensureLegalPolicies() {
  for (const entry of legalPolicyCatalog) {
    const policy = await prisma.legalPolicy.upsert({
      where: { slug: entry.slug },
      update: { title: entry.title, summary: entry.summary, sortOrder: entry.sortOrder },
      create: { slug: entry.slug, title: entry.title, summary: entry.summary, sortOrder: entry.sortOrder, requiredAtSignup: entry.requiredAtSignup },
    });
    const content = readLegalDraft(entry.slug);
    if (!content) continue;
    const loaded = await prisma.legalAuditEntry.findFirst({
      where: { policySlug: entry.slug, action: { in: ["draft.load", "draft.load-skipped"] }, details: { path: ["revision"], equals: LEGAL_DRAFT_REVISION } },
      select: { id: true },
    });
    if (loaded) continue;

    const openDraft = await prisma.legalPolicyVersion.findFirst({
      where: { policyId: policy.id, status: { in: ["DRAFT", "IN_REVIEW"] } },
      orderBy: { version: "desc" },
      select: { id: true, version: true, createdById: true, content: true },
    });
    // A system draft that someone has since edited (or sent back for changes) counts as the team's work too.
    const teamTouched =
      openDraft && openDraft.createdById === SYSTEM_ACTOR
        ? await prisma.legalAuditEntry.findFirst({
            where: { versionId: openDraft.id, actorId: { not: SYSTEM_ACTOR }, action: { in: ["version.edit", "version.return"] } },
            select: { id: true },
          })
        : null;
    if (openDraft && (openDraft.createdById !== SYSTEM_ACTOR || teamTouched)) {
      await logLegal(SYSTEM_ACTOR, "draft.load-skipped", entry.slug, openDraft.id, openDraft.version, { revision: LEGAL_DRAFT_REVISION, reason: "A team member is editing an open draft" });
      continue;
    }
    if (openDraft && openDraft.content.trim() === content) {
      await logLegal(SYSTEM_ACTOR, "draft.load", entry.slug, openDraft.id, openDraft.version, { revision: LEGAL_DRAFT_REVISION, note: "Already the current draft" });
      continue;
    }

    const published = await prisma.legalPolicyVersion.findFirst({
      where: { policyId: policy.id, status: "PUBLISHED" },
      orderBy: { version: "desc" },
      select: { id: true, version: true, content: true },
    });
    if (published && published.content.trim() === content) {
      await logLegal(SYSTEM_ACTOR, "draft.load", entry.slug, published.id, published.version, { revision: LEGAL_DRAFT_REVISION, note: "Already the published text" });
      continue;
    }

    const created = await prisma.$transaction(async (tx) => {
      if (openDraft) await tx.legalPolicyVersion.update({ where: { id: openDraft.id }, data: { status: "ARCHIVED", archivedAt: new Date() } });
      const latest = await tx.legalPolicyVersion.findFirst({ where: { policyId: policy.id }, orderBy: { version: "desc" }, select: { version: true } });
      const version = (latest?.version ?? 0) + 1;
      return tx.legalPolicyVersion.create({
        data: { policyId: policy.id, version, status: "IN_REVIEW", content, changeSummary: DRAFT_SUMMARY, createdById: SYSTEM_ACTOR, consentText: defaultConsentText(policy.title, version) },
      });
    });
    if (openDraft) await logLegal(SYSTEM_ACTOR, "version.archive", entry.slug, openDraft.id, openDraft.version, { note: "Replaced by a revised system draft", revision: LEGAL_DRAFT_REVISION });
    await logLegal(SYSTEM_ACTOR, "draft.load", entry.slug, created.id, created.version, { revision: LEGAL_DRAFT_REVISION, note: "Revised draft loaded for review" });
  }
}

export async function logLegal(actorId: string, action: string, policySlug: string, versionId: string | null, version: number | null, details?: Record<string, unknown>) {
  await prisma.legalAuditEntry
    .create({ data: { actorId, action, policySlug, versionId, version, details: details ? (JSON.parse(JSON.stringify(details)) as Prisma.InputJsonValue) : undefined } })
    .catch((error) => console.warn("[legal] audit write failed", error instanceof Error ? error.message : error));
}

/** The published version of each policy that must be accepted at sign-up. */
export async function currentRequiredPolicies(): Promise<CurrentRequired[]> {
  const policies = await prisma.legalPolicy.findMany({
    where: { requiredAtSignup: true },
    orderBy: { sortOrder: "asc" },
    include: { versions: { where: { status: "PUBLISHED" }, orderBy: { version: "desc" }, take: 1 } },
  });
  return policies
    .filter((policy) => policy.versions.length)
    .map((policy) => {
      const current = policy.versions[0];
      return {
        policyId: policy.id,
        slug: policy.slug,
        title: policy.title,
        versionId: current.id,
        version: current.version,
        requiresConsent: current.requiresConsent,
        consentText: current.consentText ?? defaultConsentText(policy.title, current.version),
      };
    });
}

export async function pendingConsentsFor(userId: string) {
  const [current, accepted] = await Promise.all([
    currentRequiredPolicies(),
    prisma.policyAcceptance.findMany({ where: { userId }, select: { policyVersionId: true, policySlug: true } }),
  ]);
  return pendingConsents(current, accepted);
}

/**
 * Records acceptance of exact versions. The wording and version are copied onto the row so
 * the record stands on its own even if the policy is later changed. Idempotent per version.
 */
export async function recordAcceptances(userId: string, versionIds: string[], source: "SIGNUP" | "RENEWAL", client: Prisma.TransactionClient = prisma) {
  const versions = await client.legalPolicyVersion.findMany({
    where: { id: { in: versionIds }, status: "PUBLISHED" },
    include: { policy: { select: { slug: true, title: true } } },
  });
  for (const version of versions) {
    await client.policyAcceptance.upsert({
      where: { userId_policyVersionId: { userId, policyVersionId: version.id } },
      update: {},
      create: {
        userId,
        policyVersionId: version.id,
        policySlug: version.policy.slug,
        version: version.version,
        consentText: version.consentText ?? defaultConsentText(version.policy.title, version.version),
        source,
      },
    });
  }
  return versions.map((version) => version.id);
}
