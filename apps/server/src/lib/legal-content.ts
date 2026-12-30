/**
 * The legal documents the app knows about. Their draft texts are Markdown files in apps/server/legal (see
 * lib/legal-policies.ts), loaded into the database for review; published text is managed from the Legal admin page.
 */

export const legalPolicyCatalog = [
  { slug: "terms", title: "Terms of Service", summary: "The agreement between you and Nexus Forge Gaming for using the app and its services.", sortOrder: 1, requiredAtSignup: true },
  { slug: "privacy", title: "Privacy Policy", summary: "What information we collect, why, and the choices you have.", sortOrder: 2, requiredAtSignup: true },
  { slug: "eula", title: "End User License Agreement", summary: "Terms for installing and running the Nexus Forge Gaming desktop app for Windows.", sortOrder: 3, requiredAtSignup: false },
  { slug: "acceptable-use", title: "Acceptable Use Policy", summary: "What you may and may not do on Nexus Forge Gaming.", sortOrder: 4, requiredAtSignup: false },
  { slug: "community-rules", title: "Community Rules", summary: "How to treat other players in forges, chat, voice and events.", sortOrder: 5, requiredAtSignup: false },
  { slug: "refunds", title: "Refund Policy", summary: "Purchases, subscriptions, cancellations and refunds.", sortOrder: 6, requiredAtSignup: false },
  { slug: "cookies", title: "Cookie Policy", summary: "Cookies and similar storage the app uses.", sortOrder: 7, requiredAtSignup: false },
  { slug: "ip", title: "Intellectual Property Policy", summary: "Copyright and trademark complaints, and how we handle them.", sortOrder: 8, requiredAtSignup: false },
  { slug: "moderation", title: "Moderation Policy", summary: "How reports are reviewed and what actions moderators can take.", sortOrder: 9, requiredAtSignup: false },
  { slug: "appeals", title: "Appeals Policy", summary: "How to appeal a moderation or account decision.", sortOrder: 10, requiredAtSignup: false },
  { slug: "virtual-currency", title: "Virtual Currency Terms", summary: "Nexus Forge Coins and other in-app items: how they work and what they are not.", sortOrder: 11, requiredAtSignup: false },
] as const;
