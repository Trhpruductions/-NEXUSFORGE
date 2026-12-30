"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { X } from "lucide-react";
import { BadgeEmblem } from "@/components/profile/badge-emblem";
import type { BrandBadge } from "@/lib/brand-badges";
import { useDialogFocus } from "@/lib/use-dialog-focus";

type ProfileBadgeStripProps = {
  badges: BrandBadge[];
  maxItems?: number;
  containerClassName?: string;
  itemClassName?: string;
  imageClassName?: string;
  /** Size of the emblem in pixels (badges are square, so the smaller of the two wins). */
  imageWidth?: number;
  imageHeight?: number;
  showLabel?: boolean;
  labelClassName?: string;
};

const EDGE = 8;
const GAP = 8;

const rarityNames: Record<BrandBadge["rarity"], { label: string; tone: string }> = {
  common: { label: "Common", tone: "text-slate-300" },
  rare: { label: "Rare", tone: "text-sky-300" },
  epic: { label: "Epic", tone: "text-violet-300" },
  // An explicit gold: the "amber" ramp is the app's blue accent.
  legendary: { label: "Legendary", tone: "text-[#ffcf5c]" },
};

function cx(...parts: Array<string | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/**
 * The name, rarity and description above a badge. Drawn on the page body so scrolling or clipping panels can't cut it
 * off, and placed below the badge when there's no room above.
 */
function BadgeTooltip({ id, badge, anchor, onClose }: { id: string; badge: BrandBadge; anchor: HTMLElement; onClose: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const tip = ref.current;
    const view = anchor.ownerDocument.defaultView;
    if (!tip || !view) return;
    const rect = anchor.getBoundingClientRect();
    const viewWidth = anchor.ownerDocument.documentElement.clientWidth || view.innerWidth;
    const above = rect.top - GAP - tip.offsetHeight;
    setPosition({
      top: above >= EDGE ? above : rect.bottom + GAP,
      left: Math.max(EDGE, Math.min(rect.left + rect.width / 2 - tip.offsetWidth / 2, viewWidth - tip.offsetWidth - EDGE)),
    });
  }, [anchor, badge]);

  // It doesn't follow the badge: scrolling or resizing just puts it away.
  useEffect(() => {
    const view = anchor.ownerDocument.defaultView;
    if (!view) return;
    view.addEventListener("scroll", onClose, true);
    view.addEventListener("resize", onClose);
    return () => {
      view.removeEventListener("scroll", onClose, true);
      view.removeEventListener("resize", onClose);
    };
  }, [anchor, onClose]);

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="nf-badge-tip pointer-events-none fixed z-[1300] w-max max-w-[220px] rounded-lg border border-white/15 bg-[#0d1119] px-3 py-2 text-left shadow-xl"
      style={position ? { top: position.top, left: position.left } : { top: 0, left: 0, visibility: "hidden" }}
    >
      <p className="text-xs font-bold text-white">{badge.label}</p>
      <p className={cx("text-[10px] font-semibold uppercase tracking-[0.14em]", rarityNames[badge.rarity].tone)}>{rarityNames[badge.rarity].label}</p>
      <p className="mt-1 text-[11px] leading-snug text-slate-300">{badge.description}</p>
    </div>,
    anchor.ownerDocument.body,
  );
}

/** The badge shown large, with its full artwork. */
function BadgeDialog({ badge, host, onClose }: { badge: BrandBadge; host: HTMLElement; onClose: () => void }) {
  const titleId = useId();
  const dialog = useDialogFocus({ open: true, onClose, labelledBy: titleId });

  return createPortal(
    <div
      className="nf-page-backdrop fixed inset-0 z-[1200] flex items-center justify-center bg-black/70 p-4"
      // This can be opened from a popover that closes on any press outside itself (the user card). The press stops
      // here, natively, so the popover (and this dialog inside it) stays open. React events also bubble out of a
      // portal to whatever wraps the badge, so clicks stop here too.
      ref={(node) => {
        if (!node) return;
        const stop = (event: Event) => event.stopPropagation();
        node.addEventListener("mousedown", stop);
        return () => node.removeEventListener("mousedown", stop);
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div {...dialog} className="nf-page-modal relative max-h-[calc(100dvh-32px)] w-full max-w-xs overflow-y-auto rounded-2xl border border-white/15 bg-[#0d1119] p-5 text-center">
        <button type="button" onClick={onClose} className="absolute right-2 top-2 rounded-md p-1.5 text-slate-400 hover:text-white" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
        <span className="nf-badge-hero flex justify-center" data-rarity={badge.rarity}>
          <BadgeEmblem badgeKey={badge.key} size={96} />
        </span>
        <h2 id={titleId} className="mt-3 text-lg font-bold text-white">{badge.label}</h2>
        <p className={cx("text-[11px] font-semibold uppercase tracking-[0.18em]", rarityNames[badge.rarity].tone)}>{rarityNames[badge.rarity].label}</p>
        <p className="mt-2 text-sm text-slate-300">{badge.description}</p>
        {badge.src ? (
          <div className="mt-4 flex justify-center rounded-xl border border-white/10 bg-black p-2">
            <Image src={badge.src} alt={`${badge.label} card art`} width={160} height={200} sizes="160px" className="object-contain" style={{ width: 160, height: 200 }} />
          </div>
        ) : null}
      </div>
    </div>,
    host,
  );
}

export function ProfileBadgeStrip({
  badges,
  maxItems,
  containerClassName,
  itemClassName,
  imageClassName,
  imageWidth,
  imageHeight,
  showLabel = false,
  labelClassName,
}: ProfileBadgeStripProps) {
  const tipId = useId();
  const [tip, setTip] = useState<{ badge: BrandBadge; anchor: HTMLElement } | null>(null);
  const [open, setOpen] = useState<{ badge: BrandBadge; host: HTMLElement } | null>(null);
  const [hideTip] = useState(() => () => setTip(null));

  if (!badges.length) {
    return null;
  }

  const visibleBadges = typeof maxItems === "number" ? badges.slice(0, maxItems) : badges;
  const hidden = badges.length - visibleBadges.length;
  const fallbackSize = showLabel ? 32 : 24;
  const size = Math.min(imageWidth ?? fallbackSize, imageHeight ?? fallbackSize);

  return (
    <div role="group" aria-label="Badges" className={cx("nf-badge-box flex w-fit max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-white/10 bg-white/[0.04] p-0.5", containerClassName)}>
      {visibleBadges.map((badge) => (
        <button
          key={badge.key}
          type="button"
          aria-label={`${badge.label} badge`}
          aria-haspopup="dialog"
          aria-describedby={tip?.badge.key === badge.key ? tipId : undefined}
          data-rarity={badge.rarity}
          className={cx("nf-badge nf-page-badge relative inline-flex cursor-pointer items-center gap-1.5 rounded-md p-0.5", itemClassName)}
          // A tap opens the detail view straight away, so only a mouse or pen gets the hover tooltip.
          onPointerEnter={(event) => {
            if (event.pointerType !== "touch") setTip({ badge, anchor: event.currentTarget });
          }}
          onPointerLeave={hideTip}
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible")) setTip({ badge, anchor: event.currentTarget });
          }}
          onBlur={hideTip}
          onKeyDown={(event) => {
            // Escape puts the tooltip away without also closing a card or dialog around the badges.
            if (event.key !== "Escape" || !tip) return;
            event.preventDefault();
            hideTip();
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            // Not every browser focuses a button on click; the dialog returns focus to whatever had it.
            event.currentTarget.focus();
            setTip(null);
            setOpen({ badge, host: event.currentTarget.ownerDocument.body });
          }}
        >
          <BadgeEmblem badgeKey={badge.key} size={size} className={imageClassName} />
          {showLabel ? <span className={cx("pr-1 text-xs font-semibold text-slate-300", labelClassName)}>{badge.label}</span> : null}
        </button>
      ))}
      {hidden > 0 ? (
        <span className="rounded-md bg-white/10 px-1.5 text-[10px] font-bold leading-5 text-slate-300" aria-label={`${hidden} more ${hidden === 1 ? "badge" : "badges"}`} role="img">
          +{hidden}
        </span>
      ) : null}
      {tip ? <BadgeTooltip id={tipId} badge={tip.badge} anchor={tip.anchor} onClose={hideTip} /> : null}
      {open ? <BadgeDialog badge={open.badge} host={open.host} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}
