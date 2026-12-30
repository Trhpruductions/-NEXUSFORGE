"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Backpack, Coins, Crown, Footprints, Glasses, HardHat, Loader2, Save, Search, Shirt, ShoppingBag, Sparkles, Sword, Trash2, X } from "lucide-react";
import { LoadingNote } from "@/components/ui/loading-note";
import { applyLoadoutPreset, deleteLoadoutPreset, getCosmeticCatalog, getCosmeticInventory, purchaseCosmetic, saveLoadoutPreset, setLoadoutSlot, type CosmeticItem, type CosmeticRarity, type CosmeticSlot, type LoadoutPreset } from "@/lib/api";
import { useAuthStore, useQueryScope } from "@/store/auth-store";
import { CosmeticArt } from "@/components/wardrobe/cosmetic-art";
import { defaultAvatarConfig } from "@/components/avatar/avatar-renderer";
import { browseItems, createPreviewStore, type RarityFilter, type SortKey } from "@/components/wardrobe/browse";
import { LoadoutStage } from "@/components/wardrobe/loadout-stage";
import { StoreCard } from "@/components/wardrobe/store-card";
import { equippedFrom } from "@/components/avatar/cosmetic-layers";
import { getAvatar } from "@/lib/api";
import { useDialogFocus } from "@/lib/use-dialog-focus";
import { MINING_ENABLED } from "@/lib/held-features";

type Filter = "all" | "outfits" | "accessories" | "cosmetics" | "emotes";

const filters: Array<{ id: Filter; label: string; slots: CosmeticSlot[] | null }> = [
  { id: "all", label: "All", slots: null },
  { id: "outfits", label: "Outfits", slots: ["TOP", "BOTTOM", "SHOES"] },
  { id: "accessories", label: "Accessories", slots: ["HEAD", "FACE", "BACK", "ACCESSORY"] },
  { id: "cosmetics", label: "Cosmetics", slots: ["HEAD", "FACE"] },
  { id: "emotes", label: "Emotes", slots: ["EMOTE"] },
];

const slotMeta: Record<CosmeticSlot, { label: string; icon: typeof Shirt }> = {
  HEAD: { label: "Head", icon: HardHat },
  FACE: { label: "Face", icon: Glasses },
  TOP: { label: "Top", icon: Shirt },
  BOTTOM: { label: "Bottom", icon: Sword },
  SHOES: { label: "Shoes", icon: Footprints },
  BACK: { label: "Back", icon: Backpack },
  ACCESSORY: { label: "Accessory", icon: Crown },
  EMOTE: { label: "Emote", icon: Sparkles },
};

const rarityMeta: Record<CosmeticRarity, { label: string }> = {
  COMMON: { label: "Common" },
  RARE: { label: "Rare" },
  EPIC: { label: "Epic" },
  LEGENDARY: { label: "Legendary" },
  MYTHIC: { label: "Mythic" },
};

const rarityFilters: Array<{ id: RarityFilter; label: string }> = [
  { id: "all", label: "All" },
  ...(Object.keys(rarityMeta) as CosmeticRarity[]).map((id) => ({ id, label: rarityMeta[id].label })),
];

const sortOptions: Array<{ id: SortKey; label: string }> = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price low to high" },
  { id: "price-desc", label: "Price high to low" },
  { id: "rarity", label: "Rarity" },
];

const panel = "vx-panel rounded-2xl p-4 nf-set-panel nf-store-panel";
const sectionTitle = "nf-heading text-[13px] font-bold uppercase tracking-[0.18em] text-white nf-set-heading";

function errorText(error: unknown) {
  if (axios.isAxiosError(error)) return (error.response?.data as { error?: string } | undefined)?.error ?? error.message;
  return error instanceof Error ? error.message : "Something went wrong";
}

function ItemArt({ item, size = 96 }: { item: CosmeticItem; size?: number }) {
  return <CosmeticArt item={item} size={size} />;
}

export function WardrobePage({ mode }: { mode: "wardrobe" | "store" }) {
  const queryClient = useQueryClient();
  const { accessToken, csrfToken } = useAuthStore();
  const queryScope = useQueryScope();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>("all");
  const [sort, setSort] = useState<SortKey>("featured");
  const [preview] = useState(createPreviewStore);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [presetName, setPresetName] = useState("");
  const [presetDialog, setPresetDialog] = useState(false);
  const presetDialogProps = useDialogFocus({ open: presetDialog, onClose: () => setPresetDialog(false), label: "Save outfit" });

  const query = useQuery({
    queryKey: ["cosmetics", mode, queryScope],
    queryFn: () => (mode === "store" ? getCosmeticCatalog(accessToken!) : getCosmeticInventory(accessToken!)),
    enabled: Boolean(accessToken),
  });
  const catalogQuery = useQuery({
    queryKey: ["cosmetics", "store", queryScope],
    queryFn: () => getCosmeticCatalog(accessToken!),
    enabled: Boolean(accessToken && mode === "wardrobe"),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["cosmetics"] });

  const equipMutation = useMutation({
    mutationFn: (input: { slot: CosmeticSlot; itemId: string | null }) => setLoadoutSlot(accessToken!, csrfToken!, input.slot, input.itemId),
    onSuccess: invalidate,
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });
  const savePresetMutation = useMutation({
    mutationFn: () => saveLoadoutPreset(accessToken!, csrfToken!, presetName.trim()),
    onSuccess: async (result) => {
      setPresetDialog(false);
      setPresetName("");
      setNotice({ tone: "ok", text: `Outfit "${result.preset.name}" saved.` });
      await invalidate();
    },
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });
  const applyPresetMutation = useMutation({
    mutationFn: (presetId: string) => applyLoadoutPreset(accessToken!, csrfToken!, presetId),
    onSuccess: invalidate,
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });
  const deletePresetMutation = useMutation({
    mutationFn: (presetId: string) => deleteLoadoutPreset(accessToken!, csrfToken!, presetId),
    onSuccess: invalidate,
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });
  const buyMutation = useMutation({
    mutationFn: (itemId: string) => purchaseCosmetic(accessToken!, csrfToken!, itemId),
    onSuccess: async (result) => {
      setNotice({ tone: "ok", text: `${result.item.name} added to your wardrobe.` });
      await invalidate();
    },
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });

  const items = useMemo(() => {
    const list = query.data?.items ?? [];
    const slots = filters.find((entry) => entry.id === filter)?.slots;
    const term = search.trim().toLowerCase();
    const matches = list.filter((item) => (!slots || slots.includes(item.slot)) && (!term || item.name.toLowerCase().includes(term) || item.rarity.toLowerCase().includes(term)));
    return browseItems(matches, rarityFilter, sort);
  }, [query.data, filter, search, rarityFilter, sort]);

  const loadout = query.data?.loadout ?? {};
  const avatarQuery = useQuery({
    queryKey: ["avatar", queryScope],
    queryFn: () => getAvatar(accessToken!),
    enabled: Boolean(accessToken),
  });
  const equippedGear = useMemo(() => equippedFrom(query.data?.items, query.data?.loadout), [query.data]);
  const allItems = mode === "store" ? query.data?.items ?? [] : [...(query.data?.items ?? []), ...(catalogQuery.data?.items ?? [])];
  const itemById = new Map(allItems.map((item) => [item.id, item] as const));
  const coins = query.data?.coins ?? 0;
  const avatarConfig = avatarQuery.data?.config ?? defaultAvatarConfig;
  const inventory = query.data as { presets?: LoadoutPreset[]; maxPresets?: number } | undefined;
  const presets: LoadoutPreset[] = mode === "wardrobe" ? inventory?.presets ?? [] : [];
  const maxPresets = inventory?.maxPresets ?? 8;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="nf-heading nf-title-gradient text-xl font-bold text-white">{mode === "store" ? "Store" : "Wardrobe & Inventory"}</h1>
          <p className="text-xs text-slate-400">{mode === "store" ? "Outfits, cosmetics and emotes. Spend Nexus Forge Coins." : "Outfits. Cosmetics. Collectibles."}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-sm font-semibold text-amber-100 nf-shop-coin">
            <Coins className="h-4 w-4 text-amber-300" /> {coins.toLocaleString()} <span className="text-[10px] uppercase tracking-[0.16em] text-amber-300/80 nf-store-coin-label">Nexus Forge Coins</span>
          </span>
          <Link href={mode === "store" ? "/app/wardrobe" : "/app/store"} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-200 hover:border-amber-400/50 nf-btn-ghost">
            {mode === "store" ? <><Shirt className="h-3.5 w-3.5" /> Wardrobe</> : <><ShoppingBag className="h-3.5 w-3.5" /> Store</>}
          </Link>
        </div>
      </div>

      {notice ? (
        <div className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs nf-pop nf-store-notice ${notice.tone === "ok" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100" : "border-rose-400/30 bg-rose-500/10 text-rose-100"}`}>
          {notice.text}
          <button type="button" onClick={() => setNotice(null)} title="Dismiss" aria-label="Dismiss"><X className="h-3.5 w-3.5" /></button>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-xl border border-white/5 bg-[#0d1119] p-1 nf-store-tabs">
              {filters.map((entry) => (
                <button key={entry.id} type="button" aria-current={filter === entry.id ? "true" : undefined} onClick={() => setFilter(entry.id)} className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition ${filter === entry.id ? "nf-set-tabon" : "text-slate-400 hover:text-white nf-store-tab"}`}>
                  {entry.label}
                </button>
              ))}
            </div>
            <div className="relative ml-auto w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input aria-label="Search items" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search items..." className="h-9 w-full rounded-full pl-9 pr-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 nf-input nf-store-search" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Rarity" className="flex flex-wrap gap-1.5">
              {rarityFilters.map((entry) => (
                <button key={entry.id} type="button" aria-pressed={rarityFilter === entry.id} data-rarity={entry.id} onClick={() => setRarityFilter(entry.id)} className="rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] nf-store-rarity">
                  {entry.label}
                </button>
              ))}
            </div>
            <label className="ml-auto flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Sort
              <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} className="h-8 rounded-lg border px-2 text-xs font-medium normal-case tracking-normal nf-store-sort">
                {sortOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          </div>

          {query.isLoading ? (
            <LoadingNote label="Loading items..." onRetry={() => void query.refetch()} />
          ) : items.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 nf-store-grid">
              {items.map((item) => (
                <StoreCard
                  key={item.id}
                  item={item}
                  mode={mode}
                  slotLabel={slotMeta[item.slot].label}
                  rarityLabel={rarityMeta[item.rarity].label}
                  canAfford={coins >= item.priceCoins}
                  buying={buyMutation.isPending}
                  equipping={equipMutation.isPending}
                  config={avatarConfig}
                  gear={equippedGear}
                  preview={preview}
                  onBuy={buyMutation.mutate}
                  onEquip={equipMutation.mutate}
                />
              ))}
            </div>
          ) : (
            <div className={`${panel} text-sm text-slate-500`}>
              {mode === "store" ? "No items match." : (
                <>Nothing here yet. Browse the <Link href="/app/store" className="text-amber-300">Store</Link>{" "}to pick up your first pieces.</>
              )}
            </div>
          )}
        </div>

        <aside className="space-y-4 nf-store-aside">
          <div className={panel}>
            <h2 className={`${sectionTitle} mb-3`}>Current Loadout</h2>
            <LoadoutStage config={avatarConfig} gear={equippedGear} items={query.data?.items ?? []} preview={preview} />
            <ul className="space-y-1.5">
              {(Object.keys(slotMeta) as CosmeticSlot[]).map((slot) => {
                const meta = slotMeta[slot];
                const item = loadout[slot] ? itemById.get(loadout[slot]!) : undefined;
                return (
                  <li key={slot} data-rarity={item?.rarity} className="flex items-center gap-3 rounded-lg border border-white/5 px-2.5 py-2 nf-set-row nf-store-slot">
                    {item ? <ItemArt item={item} size={34} /> : <span className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-dashed border-white/10 text-slate-600 nf-store-slot-empty"><meta.icon className="h-4 w-4" /></span>}
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] uppercase tracking-[0.16em] text-slate-500">{meta.label}</span>
                      <span className={`block truncate text-sm ${item ? "text-white" : "text-slate-600"}`}>{item?.name ?? "Empty"}</span>
                    </span>
                    {item ? (
                      <button type="button" onClick={() => equipMutation.mutate({ slot, itemId: null })} className="text-slate-500 hover:text-rose-300 nf-store-x" title="Unequip" aria-label="Unequip"><X className="h-3.5 w-3.5" /></button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-[11px] text-slate-500">Loadout saves automatically and shows on your profile and avatar.</p>
          </div>

          {mode === "wardrobe" ? (
            <div className={panel}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className={sectionTitle}>Outfit Presets</h2>
                <span className="text-[11px] text-slate-500">{presets.length}/{maxPresets}</span>
              </div>
              {presets.length ? (
                <ul className="space-y-1.5">
                  {presets.map((preset) => {
                    const pieces = Object.values(preset.loadout).map((itemId) => itemById.get(itemId)).filter(Boolean) as CosmeticItem[];
                    return (
                      <li key={preset.id} className="flex items-center gap-2 rounded-lg border border-white/5 px-2.5 py-2 nf-set-row">
                        <span className="flex -space-x-2">
                          {pieces.slice(0, 3).map((piece) => <span key={piece.id} className="rounded-md border border-[#0d1119] bg-[#0b0e15]"><ItemArt item={piece} size={26} /></span>)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-white">{preset.name}</span>
                          <span className="block text-[10px] uppercase tracking-[0.14em] text-slate-500">{pieces.length} pieces</span>
                        </span>
                        <button type="button" onClick={() => applyPresetMutation.mutate(preset.id)} disabled={applyPresetMutation.isPending} className="rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] disabled:opacity-50 nf-btn-primary">Wear</button>
                        <button type="button" onClick={() => window.confirm(`Delete outfit "${preset.name}"?`) && deletePresetMutation.mutate(preset.id)} className="text-slate-500 hover:text-rose-300 nf-store-x" title="Delete" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[11px] text-slate-500">Save your current loadout as an outfit to switch looks in one click.</p>
              )}
              <button type="button" onClick={() => setPresetDialog(true)} disabled={!Object.keys(loadout).length || presets.length >= maxPresets} className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-100 disabled:opacity-50 nf-btn-ghost nf-store-equip">
                <Save className="h-3.5 w-3.5" /> Save loadout
              </button>
            </div>
          ) : null}
          <div className={panel}>
            <h2 className={`${sectionTitle} mb-2`}>Earn coins</h2>
            <p className="text-sm text-slate-400">Nexus Forge Coins come from daily and community rewards.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {MINING_ENABLED && (
                <Link href="/app/mining" className="rounded-lg border border-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-200 hover:border-amber-400/50 nf-btn-ghost">Mining</Link>
              )}
              <Link href="/app/rewards" className="rounded-lg border border-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-200 hover:border-amber-400/50 nf-btn-ghost">Rewards</Link>
            </div>
          </div>
        </aside>
      </div>

      {presetDialog ? (
        <div {...presetDialogProps} className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setPresetDialog(false)} />
          <div className="relative w-full max-w-sm rounded-2xl border border-amber-500/25 bg-[#0d1119] p-5 nf-set-dialog nf-set-pop">
            <h3 className="nf-heading mb-3 text-base font-bold text-white">Save outfit</h3>
            <input aria-label="Outfit name, for example Ranked night" value={presetName} onChange={(event) => setPresetName(event.target.value)} maxLength={32} placeholder="Outfit name (e.g. Ranked night)" className="h-10 w-full rounded-lg px-3 text-sm text-slate-100 outline-none nf-input nf-store-search" />
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setPresetDialog(false)} className="rounded-lg border border-white/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-200 nf-btn-ghost">Cancel</button>
              <button type="button" onClick={() => savePresetMutation.mutate()} disabled={!presetName.trim() || savePresetMutation.isPending} className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] disabled:opacity-50 nf-btn-primary">
                {savePresetMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
