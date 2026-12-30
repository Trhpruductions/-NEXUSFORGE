"use client";

import { useSyncExternalStore } from "react";
import { parseConsent, readConsentRaw, subscribeConsent } from "@/lib/consent";

/** undefined while rendering on the server (and the first client render), null when not decided yet. */
export function useConsent() {
  const raw = useSyncExternalStore(subscribeConsent, () => readConsentRaw(), () => undefined);
  return raw === undefined ? undefined : parseConsent(raw);
}
