"use client";

import { useId, type ReactNode } from "react";
import { Lock } from "lucide-react";

type AuthFormCardProps = {
  title: string;
  subtitle: string;
  eyebrow?: string;
  footer?: ReactNode;
  children: ReactNode;
};

export function AuthFormCard({ title, subtitle, eyebrow = "Nexus Forge Gaming", footer, children }: AuthFormCardProps) {
  const titleId = useId();

  return (
    <section
      role="form"
      aria-labelledby={titleId}
      // overflow-clip, not overflow-hidden: the glow below pokes 80px past the edge, and a "hidden" box is still
      // scrollable, so focusing an input slid the whole form sideways and cut off its left side.
      className="nf-auth-card relative w-full max-w-[460px] overflow-clip rounded-[26px] border border-white/10 bg-slate-950/75 p-6 text-slate-100 shadow-[0_30px_90px_rgba(0,0,0,0.55),0_0_0_1px_color-mix(in_srgb,var(--color-amber-400)_14%,transparent)] backdrop-blur-xl sm:p-9"
    >
      {/* A slow light travelling round the edge (polish/auth.css). */}
      <span aria-hidden="true" className="nf-auth-ring" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--color-amber-200),var(--color-amber-400),var(--color-amber-600),transparent)]" />
      <div className="nf-decor pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--nexus-gold)_30%,transparent),transparent_65%)] blur-2xl" />

      <div className="relative mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.36em] text-amber-300">{eyebrow}</p>
          <h1 id={titleId} className="nf-heading text-2xl font-bold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1">
          <Lock className="h-3 w-3 text-emerald-300" />
          <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-emerald-200">Secure</span>
        </div>
      </div>

      <div className="relative space-y-5">{children}</div>

      {footer ? (
        <div className="relative mt-8 border-t border-white/8 pt-6 text-center text-xs text-slate-400">{footer}</div>
      ) : null}
    </section>
  );
}
