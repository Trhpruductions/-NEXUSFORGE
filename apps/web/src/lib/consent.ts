/**
 * The visitor's cookie choice, kept in this browser only. Pure functions with no imports, so they are unit-tested.
 * Only analytics is optional: the other things the Cookie Policy lists are needed or are the visitor's own settings.
 * Change CONSENT_VERSION when the Cookie Policy changes, and everyone is asked again.
 */
export const CONSENT_KEY = "nf-consent";
export const CONSENT_VERSION = 1;
/** The Cookie Policy says a choice is remembered for 12 months. */
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export type Consent = { version: typeof CONSENT_VERSION; analytics: boolean; decidedAt: string };
type ConsentStorage = Pick<Storage, "getItem" | "setItem">;

/** A missing, broken, old-version or out-of-date value means "not decided". */
export function parseConsent(raw: string | null | undefined, now = Date.now()): Consent | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Consent> | null;
    if (!value || value.version !== CONSENT_VERSION || typeof value.analytics !== "boolean" || typeof value.decidedAt !== "string") return null;
    const decided = Date.parse(value.decidedAt);
    if (Number.isNaN(decided) || now - decided > MAX_AGE_MS) return null;
    return { version: CONSENT_VERSION, analytics: value.analytics, decidedAt: value.decidedAt };
  } catch {
    return null;
  }
}

/** The browser's Global Privacy Control signal. Analytics stays off unless the visitor turns it on themselves. */
export function gpcEnabled(nav: unknown = typeof navigator === "undefined" ? undefined : navigator) {
  return (nav as { globalPrivacyControl?: unknown } | undefined)?.globalPrivacyControl === true;
}

/** Analytics runs only after an explicit yes. No decision (with or without GPC) is a no. */
export function analyticsAllowed(consent: Consent | null) {
  return consent?.analytics === true;
}

function browserStorage(): ConsentStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // storage blocked by the browser
  }
}

/** Used when the browser refuses to save, so the choice still holds until the page is closed. */
let unsaved: string | null = null;
const listeners = new Set<() => void>();
const openListeners = new Set<() => void>();

/** The stored text. A string (or null) so React can compare it cheaply. */
export function readConsentRaw(storage: ConsentStorage | null = browserStorage()) {
  if (unsaved) return unsaved;
  try {
    return storage?.getItem(CONSENT_KEY) ?? null;
  } catch {
    return null;
  }
}

export function readConsent(storage?: ConsentStorage | null, now?: number) {
  return parseConsent(readConsentRaw(storage), now);
}

export function writeConsent(choice: { analytics: boolean }, storage: ConsentStorage | null = browserStorage(), now = Date.now()): Consent {
  const consent: Consent = { version: CONSENT_VERSION, analytics: choice.analytics, decidedAt: new Date(now).toISOString() };
  const raw = JSON.stringify(consent);
  try {
    if (!storage) throw new Error("no storage");
    storage.setItem(CONSENT_KEY, raw);
    unsaved = null;
  } catch {
    unsaved = raw;
  }
  listeners.forEach((listener) => listener());
  return consent;
}

/** Calls back when the choice changes, here or in another tab. Returns the unsubscribe function. */
export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === CONSENT_KEY || event.key === null) listener();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/** "Cookie settings" links call this to reopen the banner's Customize panel. */
export function openCookieSettings() {
  openListeners.forEach((listener) => listener());
}

export function subscribeCookieSettings(listener: () => void) {
  openListeners.add(listener);
  return () => {
    openListeners.delete(listener);
  };
}
