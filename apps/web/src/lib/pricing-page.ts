import type { BillingReadiness, PlanTierCode } from "@/lib/api";
import { CORE_PLUS_TIER_PRICING } from "@/lib/pricing-catalog";

export type PaymentsNotice = "checking" | "unreachable" | "closed" | "test" | null;

/** The one payments notice the pricing page shows, most important first. */
export function paymentsNotice(loading: boolean, billing: Pick<BillingReadiness, "ready" | "testMode"> | null): PaymentsNotice {
  if (loading) return "checking";
  if (!billing) return "unreachable";
  if (!billing.ready) return "closed";
  return billing.testMode ? "test" : null;
}

/** "$0" for Free, "$3.99/mo" or "$39/yr" for a paid tier. */
export function tablePrice(tier: PlanTierCode, interval: "MONTHLY" | "YEARLY") {
  if (tier === "NONE") return "$0";
  const pricing = CORE_PLUS_TIER_PRICING[tier];
  return interval === "YEARLY" ? `${pricing.yearly}/yr` : `${pricing.monthly}/mo`;
}
