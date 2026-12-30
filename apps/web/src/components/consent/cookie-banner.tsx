"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { gpcEnabled, subscribeCookieSettings, writeConsent } from "@/lib/consent";
import { useConsent } from "@/components/consent/use-consent";
import styles from "./cookie-banner.module.css";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950";
// The same look for all three choices, so none is pushed over another.
const choiceButton = `flex min-h-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-2 py-1.5 text-center text-xs font-semibold leading-tight text-white transition-colors hover:border-amber-400/60 hover:bg-white/10 sm:px-4 ${focusRing}`;
const textLink = `rounded text-amber-300 underline underline-offset-2 hover:text-amber-200 ${focusRing}`;

/**
 * Asks about optional analytics until the visitor chooses, and reopens from any "Cookie settings" link.
 * It is not a dialog: nothing is dimmed or trapped, and the page stays usable behind it.
 */
export function CookieBanner() {
  const consent = useConsent();
  const [reopened, setReopened] = useState(false);
  const [view, setView] = useState<"bar" | "customize">("bar");
  const [analytics, setAnalytics] = useState(false);
  const switchRef = useRef<HTMLButtonElement>(null);
  const customizeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const focusNext = useRef<"switch" | "customize" | null>(null);

  const saved = consent?.analytics === true;

  useEffect(
    () =>
      subscribeCookieSettings(() => {
        openerRef.current = document.activeElement as HTMLElement | null;
        focusNext.current = "switch";
        setReopened(true);
        setView("customize");
        setAnalytics(saved);
        switchRef.current?.focus(); // already open
      }),
    [saved],
  );

  // Move focus along with the panel, but only after the visitor asked for it (never on first load).
  useEffect(() => {
    const target = focusNext.current === "switch" ? switchRef.current : focusNext.current === "customize" ? customizeRef.current : null;
    if (!target) return;
    focusNext.current = null;
    target.focus();
  });

  // Nothing until the browser has been read, so the server and the first client render match.
  if (consent === undefined || (consent && !reopened)) return null;

  function close() {
    setReopened(false);
    setView("bar");
    focusNext.current = null;
    openerRef.current?.focus();
    openerRef.current = null;
  }

  function choose(value: boolean) {
    writeConsent({ analytics: value });
    close();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    if (view === "customize") {
      event.stopPropagation();
      focusNext.current = "customize";
      setView("bar");
    } else if (consent) {
      event.stopPropagation();
      close();
    }
  }

  return (
    <div
      role="region"
      aria-label="Cookie choices"
      onKeyDown={onKeyDown}
      className={`${styles.banner} fixed inset-x-0 bottom-0 z-[48] max-h-[80dvh] overflow-y-auto rounded-t-2xl border border-white/10 bg-slate-950/95 p-3 text-slate-100 shadow-[0_-12px_50px_rgba(0,0,0,0.55),0_0_0_1px_color-mix(in_srgb,var(--color-amber-400)_14%,transparent)] backdrop-blur-xl sm:inset-x-4 sm:bottom-4 sm:mx-auto sm:max-w-4xl sm:rounded-2xl sm:p-4`}
    >
      {view === "bar" ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <p className={`text-xs leading-snug text-slate-300 sm:flex-1 ${consent ? "pr-8 sm:pr-0" : ""}`}>
            We use cookies needed to run the site. Analytics is optional.{" "}
            <Link href="/legal/cookies" className={textLink}>Cookie Policy</Link>
            {" · "}
            <Link href="/legal/privacy" className={textLink}>Privacy Policy</Link>
          </p>
          <div className="grid grid-cols-3 gap-2 sm:shrink-0">
            <button type="button" className={choiceButton} onClick={() => choose(true)}>Accept all</button>
            <button type="button" className={choiceButton} onClick={() => choose(false)}>
              <span>Reject <span className="whitespace-nowrap">non-essential</span></span>
            </button>
            <button
              ref={customizeRef}
              type="button"
              className={choiceButton}
              onClick={() => {
                focusNext.current = "switch";
                setAnalytics(saved);
                setView("customize");
              }}
            >
              Customize
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className={`text-sm font-semibold text-white ${consent ? "pr-8" : ""}`}>Cookie settings</p>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
            <div>
              <p className="text-xs font-semibold text-white">Necessary</p>
              <p className="text-xs text-slate-400">Keeps you signed in, protects your account and remembers your choices.</p>
            </div>
            <Switch label="Necessary" checked disabled />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
            <div>
              <p className="text-xs font-semibold text-white">Analytics</p>
              <p className="text-xs text-slate-400">Lets Cloudflare count page views, without using cookies.</p>
            </div>
            <Switch buttonRef={switchRef} label="Analytics" checked={analytics} onChange={setAnalytics} />
          </div>
          {gpcEnabled() ? <p className="text-xs text-slate-400">Your browser sends Global Privacy Control, so analytics stays off unless you turn it on.</p> : null}
          {saved && !analytics ? <p className="text-xs text-amber-200" role="status">Takes effect after you reload the page.</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400">
              <Link href="/legal/cookies" className={textLink}>Cookie Policy</Link>
              {" · "}
              <Link href="/legal/privacy" className={textLink}>Privacy Policy</Link>
            </p>
            <button type="button" className={choiceButton} onClick={() => choose(analytics)}>Save choices</button>
          </div>
        </div>
      )}
      {consent ? (
        <button type="button" aria-label="Close cookie settings" onClick={close} className={`absolute right-2 top-2 rounded-lg p-1.5 text-slate-400 hover:text-white ${view === "bar" ? "sm:hidden" : ""} ${focusRing}`}>
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

function Switch({ label, checked, disabled, onChange, buttonRef }: { label: string; checked: boolean; disabled?: boolean; onChange?: (value: boolean) => void; buttonRef?: Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={buttonRef}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${checked ? "border-amber-300 bg-amber-500" : "border-white/20 bg-slate-800"} ${focusRing}`}
    >
      <span aria-hidden="true" className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}
