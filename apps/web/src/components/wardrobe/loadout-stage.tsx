"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ComponentType } from "react";
import type { Avatar3D } from "@/components/avatar/avatar-3d";
import { AvatarRenderer } from "@/components/avatar/avatar-renderer";
import type { EquippedCosmetic } from "@/components/avatar/cosmetic-layers";
import { canUseWebGL } from "@/components/avatar/webgl";
import { withPreview, type PreviewStore } from "@/components/wardrobe/browse";
import { readLoadoutView, saveLoadoutView, subscribeLoadoutView } from "@/components/wardrobe/loadout-view";
import type { AvatarConfig, CosmeticItem } from "@/lib/api";

type Viewer = ComponentType<Parameters<typeof Avatar3D>[0]>;

let webgl: boolean | null = null;
const hasWebGL = () => (webgl ??= canUseWebGL());

/** The big avatar. Shows the tried-on item over the current gear; nothing here buys or equips. */
export function LoadoutStage({ config, gear, items, preview }: { config: AvatarConfig; gear: EquippedCosmetic[]; items: CosmeticItem[]; preview: PreviewStore }) {
  const previewId = useSyncExternalStore(preview.subscribe, preview.current, () => null);
  const item = previewId ? items.find((entry) => entry.id === previewId) : undefined;
  const worn = useMemo(() => withPreview(gear, item), [gear, item]);

  const choice = useSyncExternalStore(subscribeLoadoutView, readLoadoutView, () => "2d" as const);
  const [failed, setFailed] = useState(false);
  const [Viewer, setViewer] = useState<Viewer | null>(null);
  const [ready, setReady] = useState(false);
  const unavailable = failed || (choice === "3d" && !hasWebGL());
  const in3d = choice === "3d" && !unavailable;
  // A full "look" wears its own clothes and hides shop gear, so the shop always dresses the plain figure.
  const plain = useMemo(() => ({ ...config, outfit: "base" as const }), [config]);
  const onReady = useCallback(() => setReady(true), []);
  const onUnavailable = useCallback(() => setFailed(true), []);

  // The 3D code (and three.js behind it) is fetched only once someone asks for it.
  useEffect(() => {
    if (!in3d || Viewer) return;
    let live = true;
    import("@/components/avatar/avatar-3d").then(
      (module) => live && setViewer(() => module.Avatar3D),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [in3d, Viewer]);

  const choose = (view: "2d" | "3d") => {
    // Pressing the view that is already showing changes nothing; resetting "ready" here would leave the
    // loading note over a figure that is already drawn, since the mounted viewer reports ready only once.
    if (view === choice && !(view === "3d" && unavailable)) return;
    setReady(false);
    if (view === "3d") setFailed(false);
    saveLoadoutView(view);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") preview.clear();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  return (
    <div className="mb-3">
      <div className="relative flex items-end justify-center overflow-hidden rounded-xl border border-white/5 pt-9 nf-store-stage">
        {item ? (
          <div className="absolute inset-x-2 top-2 flex items-center gap-2 rounded-full border py-1 pl-3 pr-1 nf-store-preview">
            <span className="min-w-0 flex-1 truncate text-[11px]">Previewing: {item.name}</span>
            <button type="button" onClick={preview.clear} className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] nf-store-reset">Reset</button>
          </div>
        ) : null}
        {in3d ? (
          <div className="relative h-[240px] w-full">
            {/* Something on the back turns the figure round so it can be seen. */}
            {Viewer ? <Viewer config={plain} equipped={worn} flipped={item?.slot === "BACK"} onReady={onReady} onUnavailable={onUnavailable} className="h-full w-full cursor-grab active:cursor-grabbing" /> : null}
            {ready && Viewer ? null : <p role="status" className="absolute inset-0 flex items-center justify-center text-[11px] text-slate-400">Loading 3D view...</p>}
          </div>
        ) : (
          <AvatarRenderer config={config} size={150} showBackground={false} equipped={worn} />
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500">{unavailable ? "3D is not available on this device." : in3d ? "Drag to turn." : ""}</span>
        <div role="group" aria-label="Avatar view" className="flex gap-1 rounded-lg border border-white/10 p-0.5">
          {(["2d", "3d"] as const).map((view) => {
            const pressed = view === (in3d ? "3d" : "2d");
            return (
              <button key={view} type="button" aria-pressed={pressed} disabled={view === "3d" && choice === "3d" && unavailable} onClick={() => choose(view)} className={`rounded-md px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300 disabled:opacity-40 ${pressed ? "nf-set-tabon" : "text-slate-400 hover:text-white"}`}>
                {view.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
