"use client";

import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "subtle";
};

export function Button({ className, variant = "primary", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "nexus-interactive-btn inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/25 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-60",
        variant === "primary" && "nf-btn-primary border border-amber-300/45",
        // Plain utilities, so a className here can still override them.
        variant === "ghost" &&
          "border border-white/15 bg-white/[0.04] text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:-translate-y-[1px] hover:border-amber-400/50 hover:bg-amber-400/15 hover:text-white",
        variant === "subtle" &&
          "border border-white/10 bg-[#0d1119] text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:-translate-y-[1px] hover:border-white/20 hover:bg-amber-400 hover:text-slate-950",
        className,
      )}
      {...props}
    />
  );
}
