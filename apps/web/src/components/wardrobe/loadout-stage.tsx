"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import type { EquippedCosmetic } from "@/components/avatar/cosmetic-layers";
import { withPreview, type PreviewStore } from "@/components/wardrobe/browse";
import type { AvatarConfig, CosmeticItem } from "@/lib/api";

/** The big avatar. Shows the tried-on item over the current gear; nothing here buys or equips. */
export function LoadoutStage({ config, gear, items, preview }: { config: AvatarConfig; gear: EquippedCosmetic[]; items: CosmeticItem[]; preview: PreviewStore }) {
  const previewId = useSyncExternalStore(preview.subscribe, preview.current, () => null);
  const item = previewId ? items.find((entry) => entry.id === previewId) : undefined;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") preview.clear();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  return (
    <div className="relative mb-3 flex items-end justify-center overflow-hidden rounded-xl border border-white/5 pt-9 nf-store-stage">
      {item ? (
        <div className="absolute inset-x-2 top-2 flex items-center gap-2 rounded-full border py-1 pl-3 pr-1 nf-store-preview">
          <span className="min-w-0 flex-1 truncate text-[11px]">Previewing: {item.name}</span>
          <button type="button" onClick={preview.clear} className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] nf-store-reset">Reset</button>
        </div>
      ) : null}
      <AvatarRenderer config={config} size={150} showBackground={false} equipped={withPreview(gear, item)} />
    </div>
  );
}
