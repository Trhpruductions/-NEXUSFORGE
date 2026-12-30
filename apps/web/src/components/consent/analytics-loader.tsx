"use client";

import { useEffect } from "react";
import { analyticsAllowed } from "@/lib/consent";
import { useConsent } from "@/components/consent/use-consent";

const SCRIPT_ID = "nf-cf-beacon";

/**
 * Loads Cloudflare Web Analytics (a cookieless page-view counter) only after the visitor agrees, and only when
 * NEXT_PUBLIC_CF_BEACON_TOKEN is set. A script that has run can't be unloaded, so withdrawing applies on reload.
 */
export function AnalyticsLoader() {
  const allowed = analyticsAllowed(useConsent() ?? null);

  useEffect(() => {
    const token = process.env.NEXT_PUBLIC_CF_BEACON_TOKEN;
    if (!allowed || !token || document.getElementById(SCRIPT_ID)) return;
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.defer = true;
    script.src = "https://static.cloudflareinsights.com/beacon.min.js";
    script.setAttribute("data-cf-beacon", JSON.stringify({ token, spa: true }));
    document.body.appendChild(script);
  }, [allowed]);

  return null;
}
