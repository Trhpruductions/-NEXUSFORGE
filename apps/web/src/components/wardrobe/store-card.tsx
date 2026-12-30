"use client";

import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, Coins, Eye } from "lucide-react";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import type { EquippedCosmetic } from "@/components/avatar/cosmetic-layers";
import { frameFor, withPreview, type PreviewStore } from "@/components/wardrobe/browse";
import { CosmeticArt } from "@/components/wardrobe/cosmetic-art";
import type { AvatarConfig, CosmeticItem, CosmeticSlot } from "@/lib/api";

/** The player's avatar wearing the item, cropped to the item's slot. Drawn only once the card comes near the screen. */
function CardModel({ slot, itemKey, config, equipped }: { slot: Exclude<CosmeticSlot, "EMOTE">; itemKey: string; config: AvatarConfig; equipped: EquippedCosmetic[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: "300px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const frame = frameFor(slot, itemKey);
  return (
    <div ref={ref} aria-hidden="true" data-slot={slot} className="nf-store-model" style={{ aspectRatio: `${frame.w} / ${frame.h}` }}>
      {near ? (
        <div style={{ position: "absolute", width: `${(200 / frame.w) * 100}%`, left: `${(-frame.x / frame.w) * 100}%`, top: `${(-frame.y / frame.h) * 100}%` }}>
          <AvatarRenderer config={config} size={200} showBackground={false} equipped={equipped} />
        </div>
      ) : null}
    </div>
  );
}

type Props = {
  item: CosmeticItem;
  mode: "wardrobe" | "store";
  slotLabel: string;
  rarityLabel: string;
  canAfford: boolean;
  buying: boolean;
  equipping: boolean;
  config: AvatarConfig;
  gear: EquippedCosmetic[];
  preview: PreviewStore;
  onBuy: (itemId: string) => void;
  onEquip: (input: { slot: CosmeticSlot; itemId: string | null }) => void;
};

export const StoreCard = memo(function StoreCard({ item, mode, slotLabel, rarityLabel, canAfford, buying, equipping, config, gear, preview, onBuy, onEquip }: Props) {
  const wearable = item.slot !== "EMOTE";
  const equipped = useMemo(() => withPreview(gear, item), [gear, item]);
  const tryingOn = useSyncExternalStore(preview.subscribe, () => preview.pinned() === item.id, () => false);
  // A card that is filtered away never gets a pointer-leave event.
  useEffect(() => () => preview.leave(item.id), [preview, item.id]);
  const status = item.equipped ? "Equipped" : mode === "store" && item.owned ? "Owned" : null;

  return (
    <div
      data-rarity={item.rarity}
      data-equipped={item.equipped ? "true" : undefined}
      className="group relative overflow-hidden rounded-xl border p-3 nf-store-card"
      onPointerEnter={(event) => {
        if (wearable && event.pointerType === "mouse") preview.hover(item.id);
      }}
      onPointerLeave={() => preview.leave(item.id)}
      onFocus={(event) => {
        if (wearable && event.target.matches(":focus-visible")) preview.hover(item.id);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) preview.leave(item.id);
      }}
    >
      <div className="relative flex h-48 items-center justify-center overflow-hidden rounded-lg border border-white/5 nf-store-well">
        {item.slot === "EMOTE" ? <CosmeticArt item={item} size={112} /> : <CardModel slot={item.slot} itemKey={item.key} config={config} equipped={equipped} />}
        <span className="absolute right-2 top-2 text-[9px] font-semibold uppercase tracking-[0.14em] nf-store-slot-tag">{slotLabel}</span>
        {status ? (
          <span data-status={status} className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] nf-store-badge">
            <Check className="h-3 w-3" aria-hidden="true" /> {status}
          </span>
        ) : null}
        {wearable ? (
          <>
            <span aria-hidden="true" className="absolute bottom-2 left-2 rounded-lg border p-0.5 nf-store-icon">
              <CosmeticArt item={item} size={36} />
            </span>
            <button type="button" aria-pressed={tryingOn} aria-label={`Try on ${item.name}`} onClick={() => preview.toggle(item.id)} className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] nf-store-try">
              <Eye className="h-3 w-3" aria-hidden="true" /> Try on
            </button>
          </>
        ) : null}
      </div>
      <p className="mt-2 truncate text-sm font-semibold text-white">{item.name}</p>
      <div className="mt-0.5 flex items-center justify-between">
        <span className="rounded-full border px-2 text-[10px] font-semibold uppercase tracking-[0.12em] nf-store-chip">{rarityLabel}</span>
      </div>
      {item.description ? <p className="mt-1 line-clamp-1 text-[11px] text-slate-400">{item.description}</p> : null}
      <div className="mt-3">
        {item.owned ? (
          item.equipped ? (
            <button type="button" onClick={() => onEquip({ slot: item.slot, itemId: null })} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-200 transition hover:bg-emerald-500/20 nf-set-sheen nf-store-equipped">
              <Check className="h-3.5 w-3.5" /> Equipped
            </button>
          ) : (
            <button type="button" disabled={equipping} onClick={() => onEquip({ slot: item.slot, itemId: item.id })} className="inline-flex w-full items-center justify-center rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] disabled:opacity-50 nf-btn-ghost nf-store-equip">
              Equip
            </button>
          )
        ) : (
          <button type="button" disabled={buying || !canAfford} onClick={() => onBuy(item.id)} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] disabled:cursor-not-allowed disabled:opacity-50 nf-btn-primary nf-num nf-store-buy" title={canAfford ? "Buy" : "Not enough coins"}>
            <Coins className="h-3.5 w-3.5" /> {item.priceCoins === 0 ? "Claim" : item.priceCoins.toLocaleString()}
          </button>
        )}
      </div>
    </div>
  );
});
