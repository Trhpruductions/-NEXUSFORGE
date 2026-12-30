import type { BrandBadge } from "@/lib/brand-badges";
import Image from "next/image";

type ProfileBadgeStripProps = {
  badges: BrandBadge[];
  maxItems?: number;
  containerClassName?: string;
  itemClassName?: string;
  imageClassName?: string;
  imageWidth?: number;
  imageHeight?: number;
  showLabel?: boolean;
  labelClassName?: string;
};

function cx(...parts: Array<string | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function rarityClass(rarity: BrandBadge["rarity"]) {
  if (rarity === "legendary") {
    return "border-amber-400/70 shadow-[0_0_14px_rgba(99,192,255,0.25)]";
  }

  if (rarity === "epic") {
    return "border-fuchsia-400/65 shadow-[0_0_12px_rgba(232,121,249,0.22)]";
  }

  if (rarity === "rare") {
    return "border-amber-400/65 shadow-[0_0_10px_rgba(255,184,108,0.2)]";
  }

  return "border-white/10";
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
  if (!badges.length) {
    return null;
  }

  const visibleBadges = typeof maxItems === "number" ? badges.slice(0, maxItems) : badges;
  const resolvedWidth = imageWidth ?? (showLabel ? 192 : 24);
  const resolvedHeight = imageHeight ?? (showLabel ? 72 : 24);

  return (
    <div className={cx("flex flex-wrap gap-1", containerClassName)}>
      {visibleBadges.map((badge) => (
        <div
          key={badge.key}
          title={`${badge.label} (${badge.rarity.toUpperCase()}) - ${badge.description}`}
          className={cx(
            "nf-page-badge overflow-hidden rounded-[12px] border bg-amber-400",
            rarityClass(badge.rarity),
            itemClassName,
          )}
        >
          <Image
            src={badge.src}
            alt={`${badge.label} badge`}
            width={resolvedWidth}
            height={resolvedHeight}
            className={cx(imageClassName ?? "h-6 w-6", "object-contain")}
            // A global img rule (height: auto) outranks the size classes, so the icon size is set inline.
            style={showLabel ? undefined : { width: resolvedWidth, height: resolvedHeight }}
            onError={(event) => {
              event.currentTarget.src = "/brand/profile-badge-vip.png";
            }}
            sizes={showLabel ? "(max-width: 640px) 100vw, 320px" : `${resolvedWidth}px`}
          />
          {showLabel ? <div className={cx("px-3 py-2 text-xs font-semibold text-slate-300", labelClassName)}>{badge.label}</div> : null}
        </div>
      ))}
    </div>
  );
}

