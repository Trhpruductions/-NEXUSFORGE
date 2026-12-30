"use client";

import axios from "axios";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { Check, Info, Lock } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createCheckoutSession, getBillingPlans, getBillingReadiness, type PaidFeatureCode, type PlanInfo } from "@/lib/api";
import { megabytes, PREVIOUS_TIER, perksFor, shownUploadBytes } from "@/lib/plan-perks";
import { CORE_PLUS_TIER_PRICING } from "@/lib/pricing-catalog";
import { paymentsNotice, tablePrice } from "@/lib/pricing-page";
import { useAuthStore } from "@/store/auth-store";
import { useDialogFocus } from "@/lib/use-dialog-focus";

const tierCards = [
  {
    id: "CORE",
    name: CORE_PLUS_TIER_PRICING.CORE.label,
    monthly: CORE_PLUS_TIER_PRICING.CORE.monthly,
    yearly: CORE_PLUS_TIER_PRICING.CORE.yearly,
    yearlySavings: CORE_PLUS_TIER_PRICING.CORE.yearlySavings,
    tone: "border-amber-500/45 bg-amber-950/30 text-amber-100",
    accent: "text-amber-200",
    badge: "Lowest price",
    description: "Bigger uploads and more servers than Free.",
    cta: "Start Core",
  },
  {
    id: "PLUS",
    name: CORE_PLUS_TIER_PRICING.PLUS.label,
    monthly: CORE_PLUS_TIER_PRICING.PLUS.monthly,
    yearly: CORE_PLUS_TIER_PRICING.PLUS.yearly,
    yearlySavings: CORE_PLUS_TIER_PRICING.PLUS.yearlySavings,
    tone: "border-amber-500/50 bg-amber-950/30 text-amber-100",
    accent: "text-amber-200",
    description: "Adds ultra-quality video.",
    cta: "Upgrade to Plus",
    spotlight: true,
  },
  {
    id: "ELITE",
    name: CORE_PLUS_TIER_PRICING.ELITE.label,
    monthly: CORE_PLUS_TIER_PRICING.ELITE.monthly,
    yearly: CORE_PLUS_TIER_PRICING.ELITE.yearly,
    yearlySavings: CORE_PLUS_TIER_PRICING.ELITE.yearlySavings,
    tone: "border-amber-500/45 bg-amber-950/30 text-amber-100",
    accent: "text-amber-200",
    description: "More servers than Plus.",
    cta: "Go Elite",
  },
  {
    id: "INFINITE",
    name: CORE_PLUS_TIER_PRICING.INFINITE.label,
    monthly: CORE_PLUS_TIER_PRICING.INFINITE.monthly,
    yearly: CORE_PLUS_TIER_PRICING.INFINITE.yearly,
    yearlySavings: CORE_PLUS_TIER_PRICING.INFINITE.yearlySavings,
    tone: "border-fuchsia-500/45 bg-fuchsia-950/30 text-fuchsia-100",
    accent: "text-fuchsia-200",
    badge: "Largest limits",
    description: "The highest upload and server limits.",
    cta: "Unlock Infinite",
  },
];

const boostTierLogos = [
  { id: "CORE", label: "Starter Core", src: "/brand/tier-starter-core.png" },
  { id: "PLUS", label: "Plus Command", src: "/brand/tier-plus-command.png" },
  { id: "ELITE", label: "Elite Creator", src: "/brand/tier-elite-creator.png" },
  { id: "INFINITE", label: "Infinite League", src: "/brand/tier-infinite-league.png" },
] as const;

const tierLogoById = Object.fromEntries(boostTierLogos.map((tier) => [tier.id, tier])) as Record<
  "CORE" | "PLUS" | "ELITE" | "INFINITE",
  (typeof boostTierLogos)[number]
>;

const checkoutPreviewCopy: Record<PaidFeatureCode, { label: string; detail: string }> = {
  CORE_PLUS: {
    label: "Core+ tier upgrade",
    detail: "Your selected membership tier, billing interval, and premium perks are being prepared for checkout.",
  },
  FORGE_BOOST_PACK: {
    label: "Forge Boost Pack",
    detail: "Momentum boosts, spotlight pressure, and faster growth unlocks are being staged for purchase.",
  },
  CREATOR_CAMPAIGN_SLOT: {
    label: "Creator Campaign Slot",
    detail: "Featured placement inventory and campaign discovery rails are being reserved for this checkout.",
  },
  EVENT_TICKET_PASS: {
    label: "Event Ticket Pass",
    detail: "Premium event access and gated reward rails are being prepared for secure checkout.",
  },
  TEAM_BRANDING_KIT: {
    label: "Team Branding Kit",
    detail: "Identity art, badge assets, and premium profile cosmetics are being bundled for payment.",
  },
  ADVANCED_MODERATION_AI: {
    label: "Activity pressure",
    detail: "A rough activity score with suggested next steps for staff.",
  },
};

const NOTICE_COPY = {
  checking: "Checking payments…",
  unreachable: "We couldn't check payments just now. Reload the page to try again.",
  closed: "Purchases aren't open yet. Everything is free to use while we finish setting up payments.",
  test: "Beta: payments run in Stripe's test mode, so no real money is charged. Don't enter a real card.",
};

const PAYING_QUESTIONS: { q: string; a: ReactNode }[] = [
  { q: "Is the Free plan really free?", a: "Yes. It costs nothing, needs no card, and has the limits shown in the Free column above." },
  { q: "When does a paid plan start?", a: "As soon as the payment goes through. Paid plans renew automatically, monthly or yearly, until you cancel." },
  {
    q: "How do I cancel?",
    a: (
      <>
        Open <Link href="/app/settings?section=billing" className="text-amber-200 underline underline-offset-2">Settings → Billing &amp; Subscriptions</Link>, press Manage plan, then Manage billing. Cancelling keeps your plan until the end of the period you paid for. If you cancel at checkout, nothing is charged and nothing changes.
      </>
    ),
  },
  { q: "Who handles my card?", a: "Stripe, on its own secure checkout page. Nexus Forge never sees your card number." },
  { q: "Why is the upload size the same on every paid plan?", a: "During the beta, single uploads are capped at 95 MB while large-file storage is being set up, whatever your plan." },
  { q: "What currency are prices in?", a: "US dollars." },
];

function TableValue({ value }: { value: string | boolean }) {
  if (typeof value === "string") return value;
  return value ? (
    <>
      <Check className="nfs-tablecheck h-4 w-4 text-emerald-300" aria-hidden="true" />
      <span className="sr-only">Yes</span>
    </>
  ) : (
    <>
      <span className="text-slate-500" aria-hidden="true">-</span>
      <span className="sr-only">Not included</span>
    </>
  );
}

export function PricingAndPayments({ checkoutState }: { checkoutState?: string }) {
  const { accessToken, csrfToken, user } = useAuthStore();
  const [interval, setInterval] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [pendingCheckout, setPendingCheckout] = useState<{ featureCode: PaidFeatureCode; tier?: "CORE" | "PLUS" | "ELITE" | "INFINITE" } | null>(null);

  const checkoutMutation = useMutation({
    mutationFn: (payload: {
      featureCode: PaidFeatureCode;
      tier?: "CORE" | "PLUS" | "ELITE" | "INFINITE";
      interval?: "MONTHLY" | "YEARLY";
      quantity?: number;
    }) => createCheckoutSession(accessToken!, csrfToken!, payload),
    onSuccess: (result) => {
      if (result.url) {
        window.location.assign(result.url);
      }
    },
    onError: () => {
      setPendingCheckout(null);
    },
  });

  const plansQuery = useQuery({ queryKey: ["billing-plans"], queryFn: getBillingPlans, staleTime: 5 * 60_000 });
  const planByTier = Object.fromEntries((plansQuery.data?.plans ?? []).map((plan) => [plan.tier, plan])) as Record<string, PlanInfo>;
  const billingStatusQuery = useQuery({
    queryKey: ["billing-readiness"],
    queryFn: getBillingReadiness,
    staleTime: 30_000,
    retry: false,
  });

  const billing = billingStatusQuery.data?.billing ?? null;
  const billingLoading = billingStatusQuery.isPending;
  const billingReady = billing?.ready ?? false;
  const notice = paymentsNotice(billingLoading, billing);
  const missingTierPrices = billing?.missing.tierPrices ?? [];
  const missingAddOnPrices = billing?.missing.addOnPrices ?? [];
  // Customers get a plain message; the setup details are only for staff.
  const billingStatusDetail = !billingReady && billing && user?.isAdmin
    ? [
        !billing.configured.stripeSecretKey ? "Missing STRIPE_SECRET_KEY" : null,
        missingTierPrices.length ? `Missing tier IDs: ${missingTierPrices.slice(0, 4).join(", ")}${missingTierPrices.length > 4 ? "..." : ""}` : null,
        missingAddOnPrices.length ? `Missing add-on IDs: ${missingAddOnPrices.join(", ")}` : null,
      ]
        .filter(Boolean)
        .join(" | ")
    : null;

  const handleCheckout = (payload: {
    featureCode: PaidFeatureCode;
    tier?: "CORE" | "PLUS" | "ELITE" | "INFINITE";
    quantity?: number;
  }) => {
    if (!accessToken || !csrfToken) {
      window.location.assign("/login");
      return;
    }

    setPendingCheckout({ featureCode: payload.featureCode, tier: payload.tier });
    checkoutMutation.mutate({
      ...payload,
      interval: payload.featureCode === "CORE_PLUS" ? interval : undefined,
    });
  };

  const checkoutPreview = pendingCheckout ? checkoutPreviewCopy[pendingCheckout.featureCode] : null;
  // Blocks the page while checkout opens; nothing to press, and it can't be dismissed.
  const checkoutDialog = useDialogFocus({ open: Boolean(checkoutMutation.isPending && checkoutPreview), label: "Launching secure checkout" });
  const pendingTierName = pendingCheckout?.tier ? tierCards.find((tier) => tier.id === pendingCheckout.tier)?.name : null;
  const pendingBillingLabel = pendingCheckout?.featureCode === "CORE_PLUS" ? interval : "One-time";
  const checkoutErrorMessage = axios.isAxiosError(checkoutMutation.error)
    ? ((checkoutMutation.error.response?.data as { error?: string } | undefined)?.error ?? checkoutMutation.error.message)
    : checkoutMutation.error instanceof Error
      ? checkoutMutation.error.message
      : null;

  return (
    <section className="grid gap-4">
      {checkoutMutation.isPending && checkoutPreview ? (
        <motion.div
          {...checkoutDialog}
          aria-busy="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-700/35 px-4 backdrop-blur-md"
        >
          <div className="w-full max-w-xl rounded-[28px] border border-white/10 bg-[#0d1119] p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl nf-set-dialog">
            <p className="text-[11px] uppercase tracking-[0.26em] text-amber-300">Launching secure checkout</p>
            <h3 className="mt-3 font-[family-name:var(--font-orbitron)] text-2xl text-white">{checkoutPreview.label}</h3>
            <p className="mt-2 text-sm text-slate-400">{checkoutPreview.detail}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[22px] border border-white/10 bg-[#0d1119] p-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Tier</p>
                <p className="mt-1 text-sm font-semibold text-white">{pendingTierName ?? "One-time purchase"}</p>
              </div>
              <div className="rounded-[22px] border border-white/10 bg-[#0d1119] p-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Billing</p>
                <p className="mt-1 text-sm font-semibold text-white">{pendingBillingLabel}</p>
              </div>
              <div className="rounded-[22px] border border-white/10 bg-[#0d1119] p-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Status</p>
                <p className="mt-1 text-sm font-semibold text-amber-300">Redirecting now</p>
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{ repeat: Number.POSITIVE_INFINITY, duration: 1.1, ease: "easeInOut" }}
                className="h-full w-1/2 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-amber-300"
              />
            </div>
            <p className="mt-3 text-xs text-slate-400">Do not close the page. Nexus Forge Gaming is securing your checkout session and handing off to billing.</p>
          </div>
        </motion.div>
      ) : null}
      {checkoutState === "success" ? (
        <div className="nexus-display-panel rounded-[22px] border border-amber-400/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          Payment completed. Your subscription or entitlement is being activated now.
        </div>
      ) : null}
      {checkoutState === "cancelled" ? (
        <div className="nexus-display-panel rounded-[22px] border border-amber-400/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          Checkout was canceled. Your current access remains unchanged.
        </div>
      ) : null}

      <div className="grid min-w-0 gap-4">
        <h2 id="plans-heading" className="nfs-section-title nf-heading text-sm font-bold uppercase tracking-[0.18em] text-white">Choose your plan</h2>
        <p className="max-w-3xl text-sm text-slate-400 sm:text-base">
          Paid plans raise your upload size, server count and video quality. Pay monthly, or save with yearly billing.
        </p>
        {notice ? (
          <div role="status" className="nfs-notice">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p>{NOTICE_COPY[notice]}</p>
              {billingStatusDetail ? <p className="mt-1 break-words text-[11px] text-amber-200">{billingStatusDetail}</p> : null}
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-white/10 bg-[#11151e] px-3 py-3 text-xs text-slate-400 nf-set-row">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400">Billing interval</span>
            <div role="group" aria-label="Billing interval" className="inline-flex rounded-full border border-white/10 bg-[#0d1119] p-1">
              {(["MONTHLY", "YEARLY"] as const).map((option) => {
                const active = interval === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setInterval(option)}
                    className={`h-9 rounded-full px-4 text-xs font-semibold transition ${
                      active
                        ? "nf-set-tabon"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {option === "MONTHLY" ? "Monthly" : "Yearly"}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-amber-200">
            {interval === "YEARLY" ? "Billed once a year" : "Billed monthly, cancel any time"}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <motion.article
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="nexus-interactive-card nf-shop-tier rounded-[28px] border border-white/10 bg-[#11151e] p-4 shadow-[0_12px_28px_rgba(15,23,42,0.06)]"
          >
            <div className="nfs-free-art relative mb-3 aspect-[4/5] overflow-hidden rounded-[22px] border border-white/10 nf-shop-frame">
              <Image
                src="/brand/nexusforge-emblem.png"
                alt="Nexus Forge emblem"
                fill
                sizes="(min-width: 1280px) 18vw, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                className="object-contain p-6"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-full border border-white/10 bg-[#11151e] px-2 py-0.5 text-[11px] text-slate-300 nf-set-row">Free</div>
              <div className="text-[11px] font-semibold text-amber-300">No card needed</div>
            </div>
            <p className="mt-3 min-h-10 text-xs text-slate-400">The full app, free.</p>
            <div className="mt-3 flex items-end gap-2">
              <p className="nf-shop-price text-3xl font-semibold text-white">$0</p>
              <p className="pb-1 text-xs text-slate-400">forever</p>
            </div>
            {/* Holds the savings line's height so the perk lists line up. */}
            <p className="mt-1 text-xs" aria-hidden="true">&nbsp;</p>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
              {perksFor(planByTier.NONE, undefined).map((perk) => (
                <li key={perk} className="nfs-perk">{perk}</li>
              ))}
            </ul>
            <Link
              href={user ? "/app" : "/register?redirect=/app"}
              className="nf-btn-ghost mt-4 inline-flex h-11 w-full items-center justify-center rounded-full border border-white/15 px-3 text-center text-sm font-semibold text-white"
            >
              {user ? "Open the app" : "Create free account"}
            </Link>
            <p className="mt-2 min-h-9 text-center text-[11px] text-slate-400">Free forever. Upgrade any time.</p>
          </motion.article>
          {tierCards.map((tier, index) => (
            <motion.article
              key={tier.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.28, ease: "easeOut", delay: (index + 1) * 0.05 }}
              className={`nexus-interactive-card nf-shop-tier rounded-[28px] border bg-[#11151e] p-4 shadow-[0_12px_28px_rgba(15,23,42,0.06)] ${tier.spotlight ? "nf-shop-featured nf-edge border-amber-400/40" : "border-white/10"}`}
            >
              <div className="relative mb-3 aspect-[4/5] overflow-hidden rounded-[22px] border border-white/10 bg-[#0d1119] nf-shop-frame">
                <Image
                  src={tierLogoById[tier.id as "CORE" | "PLUS" | "ELITE" | "INFINITE"].src}
                  alt={`${tier.name} tier artwork`}
                  fill
                  sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 90vw"
                  className="object-cover object-center"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-full border border-white/10 bg-[#11151e] px-2 py-0.5 text-[11px] text-slate-300 nf-set-row">{tier.name}</div>
                {tier.badge ? <div className="text-[11px] font-semibold text-amber-300">{tier.badge}</div> : null}
              </div>
              <p className="mt-3 min-h-10 text-xs text-slate-400">{tier.description}</p>
              <div className="mt-3 flex items-end gap-2">
                <p className="nf-shop-price text-3xl font-semibold text-white">{interval === "YEARLY" ? tier.yearly : tier.monthly}</p>
                <p className="pb-1 text-xs text-slate-400">{interval === "YEARLY" ? "per year" : "per month"}</p>
              </div>
              <p className="mt-1 text-xs text-amber-300">{tier.yearlySavings}</p>
              <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                {perksFor(planByTier[tier.id], planByTier[PREVIOUS_TIER[tier.id]]).map((perk) => (
                  <li key={perk} className="nfs-perk">{perk}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => handleCheckout({ featureCode: "CORE_PLUS", tier: tier.id as "CORE" | "PLUS" | "ELITE" | "INFINITE" })}
                disabled={checkoutMutation.isPending || !billingReady}
                className={`mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold ${
                  billingReady
                    ? `transition hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 ${tier.spotlight ? "nf-btn-primary border border-amber-300 text-slate-950" : "nf-btn-ghost border border-white/15 text-white"}`
                    : "nfs-unavailable"
                }`}
              >
                {notice === "closed" || notice === "unreachable" ? (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    {notice === "closed" ? "Not open yet" : "Unavailable"}
                  </>
                ) : checkoutMutation.isPending && pendingCheckout?.tier === tier.id ? (
                  "Opening..."
                ) : (
                  tier.cta
                )}
              </button>
              <p className="mt-2 min-h-9 text-center text-[11px] text-slate-400">
                {billingReady
                  ? "Instant activation after successful payment"
                  : notice === "closed"
                    ? "Opens when payments start"
                    : notice === "unreachable"
                      ? "Reload the page to try again"
                      : "Checking payments…"}
              </p>
            </motion.article>
          ))}
        </div>
      </div>

      <motion.article
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45, ease: "easeOut", delay: 0.04 }}
        className="nexus-display-panel min-w-0 rounded-[28px] border border-white/10 bg-[#11151e] p-5 sm:p-6 nf-set-row nf-set-panel"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-amber-300">Tier Comparison</p>
            <h3 className="mt-1 font-[family-name:var(--font-orbitron)] text-xl text-white">Exactly what each plan unlocks.</h3>
          </div>
          <div className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-xs text-amber-200">
            Prices in US dollars
          </div>
        </div>
        <div role="region" aria-label="Plan comparison table" tabIndex={0} className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
            <caption className="sr-only">What each plan includes, with {interval === "YEARLY" ? "yearly" : "monthly"} prices</caption>
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th scope="col" className="nfs-rowhead py-2 pr-3 font-semibold">Feature</th>
                {(plansQuery.data?.plans ?? []).map((plan) => (
                  <th key={plan.tier} scope="col" className={`py-2 pr-3 font-semibold ${plan.tier === "PLUS" ? "nf-shop-column text-amber-200" : ""}`}>{plan.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                { label: "Price", value: (plan: PlanInfo) => tablePrice(plan.tier, interval) },
                { label: "Upload size", value: (plan: PlanInfo) => `${megabytes(shownUploadBytes(plan))}` },
                { label: "Message length", value: (plan: PlanInfo) => `${plan.messageLength.toLocaleString()} characters` },
                { label: "Servers you can be in", value: (plan: PlanInfo) => String(plan.maxServers) },
                { label: "Profile banner", value: (plan: PlanInfo) => plan.profileBanner },
                { label: "Animated (GIF) avatar", value: (plan: PlanInfo) => plan.animatedAvatar },
                { label: "Screen share / camera", value: (plan: PlanInfo) => (plan.ultraVideo ? "1440p60 / 1080p" : "1080p30 / 720p") },
              ].map((row) => (
                <tr key={row.label} className="border-b border-white/10 text-slate-400">
                  <th scope="row" className="nfs-rowhead py-2 pr-3 font-medium text-white">{row.label}</th>
                  {(plansQuery.data?.plans ?? []).map((plan) => (
                    <td key={`${row.label}-${plan.tier}`} className={`py-2 pr-3 ${plan.tier === "PLUS" ? "nf-shop-column text-amber-200" : "text-slate-400"}`}>
                      <TableValue value={row.value(plan)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-slate-400">During the beta, single uploads are capped at 95 MB while large-file storage is being set up, whatever your plan.</p>
      </motion.article>

      <div className="mt-2 grid min-w-0 gap-4">
        <h2 className="nfs-section-title nf-heading text-sm font-bold uppercase tracking-[0.18em] text-white">Questions about paying</h2>
        <div className="nfs-card nfs-faq divide-y divide-white/10">
          {PAYING_QUESTIONS.map((faq) => (
            <details key={faq.q} className="group px-5 py-4 open:bg-white/[0.03] [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-white">
                {faq.q}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/10 text-xl leading-none text-amber-200 transition group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{faq.a}</p>
            </details>
          ))}
        </div>
        <p className="text-[11px] text-slate-400">See the <Link href="/legal/terms" className="underline underline-offset-2">Terms of Service</Link> for the full terms.</p>
        {checkoutMutation.error ? <p role="alert" className="text-xs text-red-300">Checkout failed: {checkoutErrorMessage}</p> : null}
      </div>
    </section>
  );
}

