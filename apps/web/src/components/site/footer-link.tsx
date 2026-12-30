"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** A footer link that says when it points at the page you're on. */
export function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <Link href={href} aria-current={pathname === href ? "page" : undefined} className="inline-block py-1 text-slate-400 transition hover:text-white">
      {children}
    </Link>
  );
}
