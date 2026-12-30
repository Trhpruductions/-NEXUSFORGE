import type { EquippedCosmetic } from "@/components/avatar/cosmetic-layers";
import type { CosmeticItem, CosmeticRarity, CosmeticSlot } from "@/lib/api";

/** Sorting, rarity filtering and try-on logic for the store and wardrobe grid. No React here, so it can be tested. */

export type SortKey = "featured" | "price-asc" | "price-desc" | "rarity";
export type RarityFilter = "all" | CosmeticRarity;

const rarityRank: Record<CosmeticRarity, number> = { COMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 3, MYTHIC: 4 };

/** "featured" keeps the order the list came in; ties keep that order too. Rarity puts the rarest first. */
export function browseItems<T extends Pick<CosmeticItem, "priceCoins" | "rarity">>(items: T[], rarity: RarityFilter, sort: SortKey): T[] {
  const list = rarity === "all" ? [...items] : items.filter((item) => item.rarity === rarity);
  if (sort === "price-asc") list.sort((a, b) => a.priceCoins - b.priceCoins);
  if (sort === "price-desc") list.sort((a, b) => b.priceCoins - a.priceCoins);
  if (sort === "rarity") list.sort((a, b) => rarityRank[b.rarity] - rarityRank[a.rarity]);
  return list;
}

/** The current gear with one item swapped into its slot. Emotes are not drawn on the body, so they change nothing. */
export function withPreview(
  equipped: EquippedCosmetic[],
  item: Pick<CosmeticItem, "slot" | "key" | "name" | "color" | "metadata"> | undefined,
): EquippedCosmetic[] {
  if (!item || item.slot === "EMOTE") return equipped;
  const { slot, key, name, color, metadata } = item;
  return [...equipped.filter((gear) => gear.slot !== slot), { slot, key, name, color, metadata }];
}

/** Which part of the 200 x 320 avatar drawing a card shows, like a product shot on a model. */
export const slotFrames: Record<Exclude<CosmeticSlot, "EMOTE">, { x: number; y: number; w: number; h: number }> = {
  // Fitted to the redrawn figure (head about y 20 to 88, torso 90 to 182, legs 181 to 263, shoes to 278) and kept
  // close to the card's own shape, so nothing is cut at the sides. A negative y leaves headroom above tall hair.
  HEAD: { x: 45, y: -8, w: 110, h: 125 },
  FACE: { x: 54, y: 10, w: 92, h: 104 },
  TOP: { x: 12, y: -6, w: 176, h: 200 },
  ACCESSORY: { x: 12, y: -6, w: 176, h: 200 },
  BOTTOM: { x: 40, y: 140, w: 120, h: 136 },
  SHOES: { x: 56, y: 206, w: 88, h: 100 },
  BACK: { x: 4, y: 4, w: 192, h: 282 },
};

/** Items worn away from their slot's usual spot get their own crop: wrist gear on the hands, the headset on the head. */
const itemFrames: Record<string, { x: number; y: number; w: number; h: number }> = {
  "acc-wristbands": { x: 25, y: 92, w: 150, h: 170 },
  "acc-pulse-watch": { x: 25, y: 92, w: 150, h: 170 },
  "acc-headset": slotFrames.HEAD,
};

export function frameFor(slot: Exclude<CosmeticSlot, "EMOTE">, key: string) {
  return itemFrames[key] ?? slotFrames[slot];
}

/**
 * Try-on state kept outside React state, so that hovering a card re-renders only the big avatar (and a card whose
 * "Try on" button changes), not the whole grid. A hovered or focused item wins over the pinned one.
 */
export function createPreviewStore() {
  let hovered: string | null = null;
  let pinned: string | null = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    current: () => hovered ?? pinned,
    pinned: () => pinned,
    hover(id: string) {
      if (hovered === id) return;
      hovered = id;
      emit();
    },
    leave(id: string) {
      if (hovered !== id) return;
      hovered = null;
      emit();
    },
    toggle(id: string) {
      pinned = pinned === id ? null : id;
      // Switching "Try on" off should show the change at once, even with the pointer still on the card.
      hovered = null;
      emit();
    },
    clear() {
      if (hovered === null && pinned === null) return;
      hovered = null;
      pinned = null;
      emit();
    },
  };
}

export type PreviewStore = ReturnType<typeof createPreviewStore>;
