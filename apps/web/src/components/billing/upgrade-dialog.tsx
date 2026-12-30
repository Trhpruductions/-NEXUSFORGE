"use client";

import { createPortal } from "react-dom";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, X } from "lucide-react";
import { getBillingReadiness } from "@/lib/api";
import { usePaywallStore } from "@/store/paywall-store";
import { useDialogFocus } from "@/lib/use-dialog-focus";

/**
 * Shown whenever the server says something needs a higher plan (bigger upload, longer
 * message, more servers, a profile banner...). Mounted once for the whole app.
 */
export function UpgradeDialog() {
  const { prompt, close } = usePaywallStore();

  const dialog = useDialogFocus({ open: Boolean(prompt), onClose: close, labelledBy: "upgrade-title" });
  const billingStatus = useQuery({ queryKey: ["billing-readiness"], queryFn: getBillingReadiness, enabled: Boolean(prompt), staleTime: 30_000, retry: false });

  if (!prompt || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={close} />
      <div {...dialog} className="nf-set-dialog nf-set-pop relative w-full max-w-sm overflow-hidden rounded-2xl border border-amber-400/30 bg-[#0d1119] text-slate-100 shadow-[0_30px_80px_rgba(0,0,0,0.6)] nf-set-panel">
        <div className="bg-[radial-gradient(circle_at_30%_0%,rgba(99,192,255,0.25),transparent_60%)] px-5 pb-4 pt-5">
          <button type="button" onClick={close} className="absolute right-3 top-3 rounded p-1 text-slate-400 hover:text-white" aria-label="Close"><X className="h-4 w-4" /></button>
          <span className="nf-tile flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/10 text-amber-200"><Sparkles className="h-5 w-5" /></span>
          <h2 id="upgrade-title" className="mt-3 nf-title-gradient text-lg font-bold text-white">Upgrade to Core+ {prompt.requiredTierLabel}</h2>
          <p className="mt-1 text-sm text-slate-300">{prompt.message}</p>
          <p className="mt-2 text-xs text-slate-400">Paid plans renew automatically until you cancel.</p>
          {billingStatus.data?.billing.testMode ? (
            <p className="mt-1 text-xs text-amber-200">Payments are in test mode during the beta. No real charges are made.</p>
          ) : null}
        </div>
        <div className="flex gap-2 border-t border-white/5 px-5 py-4">
          <Link href="/pricing" onClick={close} className="flex-1 rounded-lg px-3 py-2 text-center text-xs font-bold text-slate-950 nf-btn-primary">See plans</Link>
          <button type="button" onClick={close} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:border-white/25 nf-btn-ghost">Not now</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
