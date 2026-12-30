"use client";

import { forwardRef, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { AlertCircle, ArrowBigUpDash, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

type AuthFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export const authInputClass =
  "h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-400/70 focus:border-amber-400/60 focus:bg-white/[0.06] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-amber-400)_25%,transparent)] disabled:cursor-not-allowed disabled:opacity-60 [color-scheme:dark]";

// Colours come from the theme's accent ramp, so the button follows Settings → Appearance & Sounds.
export const authPrimaryButtonClass =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,var(--color-amber-200),var(--color-amber-400)_55%,var(--color-amber-600))] px-6 text-xs font-bold uppercase tracking-[0.2em] text-slate-950 shadow-[0_14px_40px_color-mix(in_srgb,var(--color-amber-400)_35%,transparent)] transition hover:-translate-y-px hover:shadow-[0_18px_46px_color-mix(in_srgb,var(--color-amber-400)_50%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";

/** The box for a problem the server reported: an icon as well as colour, and announced straight away. */
export function AuthError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="nf-auth-error flex items-start gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(function AuthField(
  { label, error, className, id, type = "text", onKeyDown, onKeyUp, onBlur, ...props },
  ref,
) {
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const errorId = error && id ? `${id}-error` : undefined;
  // Browsers only reveal Caps Lock on a key or mouse event, so it is read while the person types.
  const [capsLock, setCapsLock] = useState(false);
  const capsId = isPassword && capsLock && id ? `${id}-caps` : undefined;
  const readCapsLock = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isPassword) setCapsLock(event.getModifierState("CapsLock"));
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">
        {label}
      </label>
      <div>
        <div className="relative">
          <input
            ref={ref}
            id={id}
            type={isPassword && revealed ? "text" : type}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={[errorId, capsId].filter(Boolean).join(" ") || undefined}
            className={cn(authInputClass, isPassword && "pr-14", error && "border-rose-400/60", className)}
            {...props}
            onKeyDown={(event) => {
              readCapsLock(event);
              onKeyDown?.(event);
            }}
            onKeyUp={(event) => {
              readCapsLock(event);
              onKeyUp?.(event);
            }}
            onBlur={(event) => {
              setCapsLock(false);
              onBlur?.(event);
            }}
          />
          {isPassword ? (
            <button
              type="button"
              onClick={() => setRevealed((value) => !value)}
              aria-label={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
              className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
            >
              {revealed ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          ) : null}
        </div>
        {/* Always present, so screen readers notice when the warning appears; empty, it takes no room. */}
        {isPassword ? (
          <div aria-live="polite">
            {capsLock ? (
              <p id={capsId} className="mt-2 flex items-center gap-1.5 text-xs text-yellow-200">
                <ArrowBigUpDash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Caps Lock is on
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      ) : null}
    </div>
  );
});
