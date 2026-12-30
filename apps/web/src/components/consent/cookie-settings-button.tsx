"use client";

import { openCookieSettings } from "@/lib/consent";

/** Reopens the cookie choices. Styled by whoever places it, so it matches the links or buttons around it. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={openCookieSettings}>
      Cookie settings
    </button>
  );
}
