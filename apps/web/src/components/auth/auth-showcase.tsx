"use client";

import type { ReactNode } from "react";
import { Gamepad2, Mic2, ShoppingBag, Users2 } from "lucide-react";
import { AvatarRenderer, defaultAvatarConfig } from "@/components/avatar/avatar-renderer";
import type { EquippedCosmetic } from "@/components/avatar/cosmetic-layers";
import type { AvatarConfig } from "@/lib/api";

/**
 * The picture side of the sign-in screens: real avatars in real shop outfits, drawn by the same renderer the app uses.
 * Nobody is signed in yet, so there is no inventory to ask. The items below are copied from the server's catalog
 * (apps/server/src/lib/cosmetic-catalog.ts): same keys and colours.
 */

type Character = { config: AvatarConfig; equipped: EquippedCosmetic[] };

const look = (config: Partial<AvatarConfig>, equipped: EquippedCosmetic[]): Character => ({
  config: { ...defaultAvatarConfig, ...config },
  equipped,
});

// Hoodie, cargos and boots.
const trail = look({ body: "athletic", skin: "#b9784c", hair: "curls", hairColor: "#2b1d16", face: "grin" }, [
  { slot: "TOP", key: "top-circuit-hoodie", name: "Circuit Hoodie", color: "#1f2937", metadata: { accent: "#22d3ee" } },
  { slot: "BOTTOM", key: "bottom-trail-cargo", name: "Trail Cargo", color: "#78716c", metadata: { accent: "#292524" } },
  { slot: "SHOES", key: "shoes-trail-boots", name: "Trail Boots", color: "#92400e", metadata: { accent: "#fcd34d" } },
]);

// Robe and wings.
const aurora = look({ body: "slim", skin: "#f1c9a5", hair: "long", hairColor: "#a78bfa", hairLength: 75, eyes: "round", face: "smirk", accent: "#34d399" }, [
  { slot: "TOP", key: "top-aurora-robe", name: "Aurora Robe", color: "#312e81", metadata: { accent: "#34d399" } },
  { slot: "BACK", key: "back-flux-wings", name: "Flux Wings", color: "#06b6d4", metadata: { accent: "#f0abfc" } },
  { slot: "SHOES", key: "shoes-hover-soles", name: "Hover Soles", color: "#e2e8f0", metadata: { accent: "#38bdf8" } },
]);

// Jacket and helm.
const vanguard = look({ body: "broad", skin: "#6f4330", hair: "buzz", hairColor: "#111111" }, [
  { slot: "TOP", key: "top-neon-drift-jacket", name: "Neon Drift Jacket", color: "#1d4ed8", metadata: { accent: "#22d3ee" } },
  { slot: "BOTTOM", key: "bottom-tactical-pants", name: "Tactical Pants", color: "#1f2937" },
  { slot: "SHOES", key: "shoes-neon-hightops", name: "Neon High Tops", color: "#111827", metadata: { accent: "#a3e635" } },
  { slot: "HEAD", key: "head-vanguard-helm", name: "Vanguard Helm", color: "#94a3b8", metadata: { accent: "#ef4444" } },
]);

const features = [
  { icon: Gamepad2, label: "Forges" },
  { icon: Mic2, label: "Voice & stages" },
  { icon: Users2, label: "Friends & DMs" },
  { icon: ShoppingBag, label: "Avatar shop" },
];

function Figure({ character, className }: { character: Character; className?: string }) {
  return (
    <div className={className ? `nf-auth-figure ${className}` : "nf-auth-figure"}>
      <AvatarRenderer config={character.config} equipped={character.equipped} showBackground={false} />
    </div>
  );
}

/** A lit forge platform with whoever stands on it. Purely decorative. */
function Stage({ solo }: { solo?: boolean }) {
  return (
    <div aria-hidden="true" className={solo ? "nf-auth-stage nf-auth-stage-solo" : "nf-auth-stage"}>
      <span className="nf-auth-spotlight" />
      <span className="nf-auth-embers" />
      <span className="nf-auth-platform">
        <span className="nf-auth-platform-ring" />
      </span>
      {solo ? (
        <Figure character={trail} />
      ) : (
        <>
          <Figure character={trail} className="nf-auth-figure-left" />
          <Figure character={aurora} className="nf-auth-figure-centre" />
          <Figure character={vanguard} className="nf-auth-figure-right" />
        </>
      )}
    </div>
  );
}

export function OpenBetaChip() {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.3em] text-amber-200">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_10px_var(--color-amber-400)]" />
      Open beta
    </div>
  );
}

type AuthHeroProps = {
  title: string;
  /** The second line of the heading, in the accent gradient. */
  accent: string;
  children: ReactNode;
  /** Recovery screens are calmer: one avatar, a plain note and no feature chips. */
  calm?: boolean;
  note?: ReactNode;
};

export function AuthHero({ title, accent, children, calm, note }: AuthHeroProps) {
  return (
    <div className="nf-auth-hero">
      <OpenBetaChip />
      <h2 className="nf-heading nf-auth-title">
        {title}
        <span className="nf-auth-heading block">{accent}</span>
      </h2>
      <p className="max-w-md text-sm leading-relaxed text-slate-300">{children}</p>
      <Stage solo={calm} />
      {calm ? (
        note ? <p className="nf-auth-note">{note}</p> : null
      ) : (
        <ul className="nf-auth-chips">
          {features.map((item) => (
            <li key={item.label} className="nf-auth-chip">
              <item.icon aria-hidden="true" className="h-3.5 w-3.5 text-amber-300" />
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Phones have no room for the hero: one avatar and the beta chip sit beside the logo, above the form. */
export function AuthPhoneAvatar() {
  return (
    <div className="flex items-center gap-2">
      <div aria-hidden="true" className="nf-auth-mini">
        <Figure character={aurora} />
      </div>
      <OpenBetaChip />
    </div>
  );
}
