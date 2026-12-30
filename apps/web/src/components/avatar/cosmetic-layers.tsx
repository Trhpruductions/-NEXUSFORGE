"use client";

import type { CosmeticSlot } from "@/lib/api";
import { darken, lighten, Pants, Rim, Shoes, SIDES, Soft, Solid, Top, type Rig } from "@/components/avatar/avatar-rig";
import { EXTRA_ACCESSORIES, EXTRA_BACKS, EXTRA_BOTTOMS, EXTRA_FACES, EXTRA_HEADS, EXTRA_SHOES, EXTRA_TOPS } from "@/components/avatar/cosmetic-layers-extra";

/**
 * Artwork for equipped cosmetics. Clothing is built on the avatar's rig (see avatar-rig.tsx)
 * so it follows the body exactly; head, face and back gear is drawn in catalog space and
 * mapped onto the figure by AvatarRenderer. Each item key gets its own shape so gear is
 * recognisable at thumbnail size as well as in the studio.
 *
 * Anything unknown falls back to a plain tinted shape for its slot, so a newly seeded
 * item still shows up on the character instead of vanishing.
 */

export type EquippedCosmetic = {
  slot: CosmeticSlot;
  key: string;
  name: string;
  color?: string | null;
  metadata?: { accent?: string } | null;
};

function colorOf(item: EquippedCosmetic, fallback: string) {
  return item.color || fallback;
}

function accentOf(item: EquippedCosmetic, fallback: string) {
  return item.metadata?.accent || fallback;
}

/** Draws an item from cosmetic-layers-extra.tsx, or nothing when the key has no entry there. */
function extraArt(art: typeof EXTRA_TOPS, item: EquippedCosmetic, rig: Rig, base: string, glow: string, accent: string, skin = "#d9a577") {
  return art[item.key]?.({ base, glow, skin, accent, rig, dark: darken(base, 0.3), light: lighten(base, 0.2) }) ?? null;
}

type LayerProps = { item: EquippedCosmetic; accent: string; rig: Rig };

/** Drawn behind the body: packs and wings sit under the torso. */
export function CosmeticBackLayer({ item, accent, rig }: LayerProps) {
  const base = colorOf(item, "#0f172a");
  const glow = accentOf(item, accent);

  if (item.key === "back-flux-wings") {
    return (
      <g>
        <Solid rig={rig} d="M76 128 q-48 -34 -70 10 q28 -10 40 8 q-26 4 -34 30 q36 -16 62 -24 z" fill={base} fillOpacity={0.9} />
        <Solid rig={rig} d="M124 128 q48 -34 70 10 q-28 -10 -40 8 q26 4 34 30 q-36 -16 -62 -24 z" fill={base} fillOpacity={0.9} />
        <path d="M76 128 q-48 -34 -70 10 M124 128 q48 -34 70 10" stroke={lighten(glow, 0.4)} strokeWidth="2.2" fill="none" />
        <path d="M66 142 q-36 -8 -48 18 M134 142 q36 -8 48 18" stroke={lighten(glow, 0.5)} strokeWidth="1.6" fill="none" opacity="0.8" />
      </g>
    );
  }

  if (item.key === "back-neon-backpack") {
    return (
      <g>
        <Solid rig={rig} d="M50 110 q0 -30 24 -30 h52 q24 0 24 30 v72 q0 16 -16 16 h-68 q-16 0 -16 -16 z" fill={darken(base, 0.1)} />
        <Solid rig={rig} d="M38 140 h16 v48 h-16 q-6 -24 0 -48 z M146 140 h16 q6 24 0 48 h-16 z" fill={lighten(base, 0.12)} />
        <path d="M43 150 v28 M157 150 v28" stroke={glow} strokeWidth="4" strokeLinecap="round" />
        <path d="M62 92 q38 -14 76 0" stroke={glow} strokeWidth="3.5" fill="none" />
      </g>
    );
  }

  return extraArt(EXTRA_BACKS, item, rig, base, glow, accent) ?? <Solid rig={rig} d="M62 126 h76 v70 h-76 z" fill={darken(base, 0.1)} />;
}

/** Straps and trim that belong in front of the torso for back-slot gear. */
export function CosmeticBackStraps({ item, accent, rig }: LayerProps) {
  if (item.key !== "back-neon-backpack") return null;
  const glow = accentOf(item, accent);
  const strap = darken(colorOf(item, "#0f172a"), 0.05);
  return (
    <g>
      {SIDES.map((s) => {
        const d = `M${100 + s * (rig.shoulder - 11)} 100 Q${100 + s * (rig.shoulder - 4)} 122 ${100 + s * (rig.waist - 1)} 150`;
        return (
          <g key={s} fill="none" strokeLinecap="round">
            <path d={d} stroke={strap} strokeWidth="7" />
            <path d={d} stroke={glow} strokeWidth="1.6" opacity="0.85" />
          </g>
        );
      })}
    </g>
  );
}

export function CosmeticTopLayer({ item, accent, skin = "#d9a577", rig }: LayerProps & { skin?: string }) {
  const base = colorOf(item, "#334155");
  const glow = accentOf(item, accent);
  const extra = extraArt(EXTRA_TOPS, item, rig, base, glow, accent, skin);
  if (extra) return <g>{extra}</g>;

  const { neck, waist, hip } = rig;
  const shared = { rig, color: base, skin, accent };

  if (item.key === "top-esports-jersey") {
    return (
      <g>
        <Top {...shared} sleeve={0.42} cuff={glow}>
          <path d="M40 90 H160 V112 Q100 128 40 112 Z" fill={lighten(base, 0.14)} />
          <path d={`M${100 - waist + 5} 112 L${100 - waist + 1} 190 M${100 + waist - 5} 112 L${100 + waist - 1} 190`} stroke={glow} strokeWidth="3.5" opacity="0.9" />
          <text x="100" y="158" textAnchor="middle" fontSize="30" fontWeight="800" fill={lighten(base, 0.75)} stroke={darken(base, 0.45)} strokeWidth="1">
            7
          </text>
        </Top>
        <path d={`M${100 - neck - 2} 91 Q100 111 ${100 + neck + 2} 91`} stroke={glow} strokeWidth="3" fill="none" />
      </g>
    );
  }

  if (item.key === "top-vexora-hoodie") {
    return (
      <g>
        <Top {...shared} pad={1} cuff={glow}>
          <Solid rig={rig} d={`M${100 - waist + 4} 156 H${100 + waist - 4} L${100 + waist + 1} 174 H${100 - waist - 1} Z`} fill={darken(base, 0.25)} />
          <path d={`M${100 - hip - 4} 177 Q100 182 ${100 + hip + 4} 177`} stroke={glow} strokeWidth="2" fill="none" />
        </Top>
        <Solid rig={rig} d={`M${100 - neck - 3} 89 C${100 - neck - 11} 97 ${100 - 10} 116 100 117 C110 116 ${100 + neck + 11} 97 ${100 + neck + 3} 89 C${100 + neck} 101 ${100 - neck} 101 ${100 - neck - 3} 89 Z`} fill={lighten(base, 0.12)} />
        <path d="M95 111 v18 M105 111 v18" stroke={glow} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M100 133 l-9 16 h6 l3 -5.5 l3 5.5 h6 z" fill={glow} />
      </g>
    );
  }

  if (item.key === "top-neon-drift-jacket") {
    return (
      <g>
        <Top {...shared} pad={1.2} cuff={darken(base, 0.4)}>
          {/* open front showing the liner */}
          <path d="M91 90 L109 90 L105 192 L95 192 Z" fill={lighten(base, 0.55)} />
          <path d="M91 90 L86 108 L95 120 L95 192 M109 90 L114 108 L105 120 L105 192" stroke={darken(base, 0.5)} strokeWidth="2.4" fill="none" />
          <path d={`M40 128 Q70 140 93 136 M160 128 Q130 140 107 136`} stroke={glow} strokeWidth="3" fill="none" />
          <path d={`M40 152 Q70 162 94 158 M160 152 Q130 162 106 158`} stroke={glow} strokeWidth="1.8" fill="none" opacity="0.75" />
          <path d={`M40 174 H94 M106 174 H160`} stroke={darken(base, 0.45)} strokeWidth="7" />
        </Top>
        {SIDES.map((s) => (
          <path key={s} d={rig.arm(s, 0.95, -rig.arm * 0.2, 0.1).edge} stroke={glow} strokeWidth="1.6" fill="none" opacity="0.9" />
        ))}
      </g>
    );
  }

  return (
    <g>
      <Top {...shared} sleeve={0.42} cuff={lighten(base, 0.22)}>
        <path d="M100 132 l-9 15 h18 z" fill={glow} opacity="0.95" />
        <path d="M89 152 h22" stroke={glow} strokeWidth="2" strokeLinecap="round" />
      </Top>
      <path d={`M${100 - neck - 1.5} 91 Q100 109 ${100 + neck + 1.5} 91`} stroke={lighten(base, 0.3)} strokeWidth="2.4" fill="none" />
    </g>
  );
}

export function CosmeticBottomLayer({ item, accent, skin = "#d9a577", rig }: LayerProps & { skin?: string }) {
  const base = colorOf(item, "#1f2937");
  const glow = accentOf(item, accent);
  const extra = extraArt(EXTRA_BOTTOMS, item, rig, base, glow, accent, skin);
  if (extra) return <g>{extra}</g>;

  const shared = { rig, color: base, skin, accent };

  if (item.key === "bottom-track-pants") {
    return (
      <g>
        <Pants {...shared}>
          {SIDES.map((s) => (
            <path key={s} d={`M${100 + s * (rig.hip - 3)} 174 L${rig.legPoint(s, 0.5).p[0] + s * rig.legPoint(s, 0.5).w * 0.55} 222 L${rig.legPoint(s, 1).p[0] + s * rig.legPoint(s, 1).w * 0.5} 266`} stroke={glow} strokeWidth="3" fill="none" />
          ))}
        </Pants>
        {SIDES.map((s) => <Solid key={s} rig={rig} d={rig.leg(s, 1, 0.3, 0.93).d} fill={darken(base, 0.2)} />)}
      </g>
    );
  }

  if (item.key === "bottom-tactical-pants") {
    return (
      <g>
        <Pants {...shared} pad={0.8} />
        {SIDES.map((s) => {
          const { p, w } = rig.legPoint(s, 0.34);
          const knee = rig.legPoint(s, 0.68);
          return (
            <g key={s}>
              <Solid rig={rig} d={`M${p[0] - w * 0.1 + s * w * 0.35 - 6} ${p[1] - 7} h12 v15 q-6 3 -12 0 z`} fill={darken(base, 0.2)} />
              <path d={`M${p[0] + s * w * 0.35 - 6} ${p[1] - 2} h12`} stroke={lighten(base, 0.3)} strokeWidth="1" />
              <path d={`M${knee.p[0] - knee.w} ${knee.p[1]} h${knee.w * 2}`} stroke={darken(base, 0.55)} strokeWidth="4" />
            </g>
          );
        })}
        <path d={`M${100 - rig.hip + 1} 179 Q100 184 ${100 + rig.hip - 1} 179`} stroke={darken(base, 0.5)} strokeWidth="4" fill="none" />
      </g>
    );
  }

  return (
    <g>
      <Pants {...shared} />
      {item.key === "bottom-armored-legs"
        ? SIDES.map((s) => {
            const thigh = rig.legPoint(s, 0.22);
            const knee = rig.legPoint(s, 0.52);
            return (
              <g key={s}>
                <Solid rig={rig} d={`M${thigh.p[0] - thigh.w - 1} ${thigh.p[1] - 8} q${thigh.w + 1} -5 ${thigh.w * 2 + 2} 0 l-2 26 q${-thigh.w + 1} 7 ${-thigh.w * 2 + 2} 0 z`} fill={lighten(base, 0.22)} />
                <Solid rig={rig} d={rig.leg(s, 0.93, 1.6, 0.6).d} fill={lighten(base, 0.14)} />
                <Solid rig={rig} d={`M${knee.p[0]} ${knee.p[1] - 9} l${knee.w + 2} 7 l-3 9 l${-knee.w + 1} 4 l${-knee.w + 1} -4 l-3 -9 z`} fill={lighten(base, 0.35)} shade="ball" />
                <path d={`M${knee.p[0] - knee.w * 0.7} 250 h${knee.w * 1.4}`} stroke={glow} strokeWidth="2" />
              </g>
            );
          })
        : null}
    </g>
  );
}

export function CosmeticShoesLayer({ item, accent, rig }: LayerProps & { skin?: string }) {
  const base = colorOf(item, "#e2e8f0");
  const glow = accentOf(item, accent);
  const extra = extraArt(EXTRA_SHOES, item, rig, base, glow, accent);
  if (extra) return <g>{extra}</g>;

  const classic = item.key === "shoes-court-classic";
  return (
    <Shoes rig={rig} color={base} accent={accent} sole={classic ? darken(base, 0.12) : "#f8fafc"}>
      {(s, x, w) => (
        <>
          {item.key === "shoes-gold-runners" ? (
            <path d={`M${x - s * w} 263 q${s * w} 10 ${s * (w * 2 + 3)} 3 M${x - s * w} 268 q${s * w} 5 ${s * w * 1.6} 2`} stroke={lighten(base, 0.65)} strokeWidth="1.6" fill="none" />
          ) : item.key === "shoes-galaxy" ? (
            <g fill={lighten(glow, 0.5)}>
              <circle cx={x - s * 3} cy="265" r="1.3" />
              <circle cx={x + s * 3} cy="269" r="0.9" />
              <circle cx={x + s * 8} cy="270" r="1.2" />
              <circle cx={x + s * 1} cy="260" r="0.8" />
              <path d={`M${x - s * w} 270 q${s * w} -6 ${s * (w * 2 + 5)} 0`} stroke={glow} strokeWidth="1.2" fill="none" />
            </g>
          ) : classic ? (
            <path d={`M${x - s * w} 267 h${s * (w * 2 + 4)} M${x} 257 v8`} stroke={darken(base, 0.35)} strokeWidth="1.6" />
          ) : null}
          <path d={`M${x - 3} 259 h6 M${x - 2.5 + s} 262.5 h6`} stroke={darken(base, 0.35)} strokeWidth="1" strokeLinecap="round" />
          <path d={`M${x - s * (w + 1)} 273 Q${x} 274.5 ${x + s * (w + 7)} 271.5`} stroke={glow} strokeWidth="1.6" fill="none" />
        </>
      )}
    </Shoes>
  );
}

/** Hats and helmets, drawn over the hair. */
export function CosmeticHeadLayer({ item, accent, rig }: LayerProps) {
  const base = colorOf(item, "#0b0f19");
  const glow = accentOf(item, accent);
  const extra = extraArt(EXTRA_HEADS, item, rig, base, glow, accent);
  if (extra) return <g>{extra}</g>;

  if (item.key === "head-crown") {
    return (
      <g>
        <Solid rig={rig} d="M74 38 l8 -20 l9 12 l9 -18 l9 18 l9 -12 l8 20 z" fill={base} />
        <Solid rig={rig} d="M74 36 h52 v8 q-26 5 -52 0 z" fill={darken(base, 0.15)} />
        <circle cx="100" cy="24" r="3" fill={lighten(glow, 0.45)} />
        <circle cx="83" cy="30" r="2.2" fill={lighten(glow, 0.3)} />
        <circle cx="117" cy="30" r="2.2" fill={lighten(glow, 0.3)} />
        <path d="M76 39 q24 4 48 0" stroke={lighten(base, 0.6)} strokeWidth="1" fill="none" />
      </g>
    );
  }

  if (item.key === "head-snapback") {
    return (
      <g>
        <Solid rig={rig} d="M68 54 q-2 -40 32 -40 q34 0 32 40 q-32 -12 -64 0 z" fill={base} shade="ball" />
        <Solid rig={rig} d="M68 52 q32 -12 64 0 q4 10 -2 10 q-30 -10 -60 0 q-6 0 -2 -10 z" fill={darken(base, 0.25)} />
        <path d="M70 48 q30 -10 60 0" stroke={glow} strokeWidth="2" fill="none" />
        <path d="M100 14 v10 M84 20 q-6 12 -6 26 M116 20 q6 12 6 26" stroke={lighten(base, 0.25)} strokeWidth="0.8" fill="none" />
        <path d="M100 26 l-6 11 h4 l2 -3.5 l2 3.5 h4 z" fill={glow} />
      </g>
    );
  }

  if (item.key === "head-rogue-mask") {
    return (
      <g>
        <Solid rig={rig} d="M68 60 q32 -14 64 0 l-3 18 q-30 12 -58 0 z" fill={base} />
        <path d="M76 66 q10 -6 20 2 q-10 7 -20 -2 z M124 66 q-10 -6 -20 2 q10 7 20 -2 z" fill={glow} />
        <path d="M72 76 q28 10 56 0" stroke={lighten(base, 0.25)} strokeWidth="1.5" fill="none" />
        <Soft rig={rig} cx={86} cy={66} rx={7} ry={3} kind="lit" />
      </g>
    );
  }

  return (
    <g>
      <Solid rig={rig} d="M70 54 q0 -34 30 -34 q30 0 30 34 q-30 -10 -60 0 z" fill={base} shade="ball" />
      <path d="M70 52 q30 -10 60 0" stroke={glow} strokeWidth="2" fill="none" opacity="0.8" />
    </g>
  );
}

/** Paint, lenses and masks that sit on the face. */
export function CosmeticFaceLayer({ item, accent, rig }: LayerProps) {
  const base = colorOf(item, "#dc2626");
  const glow = accentOf(item, accent);

  if (item.key === "face-war-paint") {
    return (
      <g fill={base} opacity="0.88">
        <path d="M73 76 q10 -3 18 2 l-1 4 q-9 -5 -17 -2 z" />
        <path d="M75 83 q9 -2 16 2 l-1 4 q-8 -4 -15 -2 z" />
        <path d="M127 76 q-10 -3 -18 2 l1 4 q9 -5 17 -2 z" />
        <path d="M125 83 q-9 -2 -16 2 l1 4 q8 -4 15 -2 z" />
      </g>
    );
  }

  if (item.key === "face-cyber-shades") {
    return (
      <g>
        <Solid rig={rig} d="M70 62 q30 -8 60 0 l-3 15 q-15 6 -27 -3 q-12 9 -27 3 z" fill={darken(base, 0.55)} line={0.7} />
        <Solid rig={rig} d="M74 65 q26 -6 52 0 l-2 9 q-13 4 -24 -3 q-11 7 -24 3 z" fill={base} />
        <path d="M78 68 q14 -4 28 -3 M112 66 l8 1" stroke={lighten(glow, 0.65)} strokeWidth="2" fill="none" opacity="0.85" strokeLinecap="round" />
        <path d="M63 66 h8 M129 66 h8" stroke={darken(base, 0.6)} strokeWidth="3" />
      </g>
    );
  }

  return extraArt(EXTRA_FACES, item, rig, base, glow, accent) ?? <Solid rig={rig} d="M72 82 q28 18 56 0 v12 q-28 12 -56 0 z" fill={base} />;
}

export function CosmeticAccessoryLayer({ item, accent, rig, headFit }: LayerProps & { headFit: string }) {
  const base = colorOf(item, "#1e293b");
  const glow = accentOf(item, accent);

  if (item.key === "acc-headset") {
    return (
      <g transform={headFit}>
        <path d="M66 70 C58 24 82 8 100 8 C118 8 142 24 134 70" stroke={darken(base, 0.2)} strokeWidth="7" fill="none" />
        <path d="M70 46 C74 24 88 12 100 12" stroke={lighten(base, 0.35)} strokeWidth="1.6" fill="none" />
        <Solid rig={rig} d="M60 62 q12 -4 12 14 q0 18 -12 14 q-6 -14 0 -28 z" fill={base} />
        <Solid rig={rig} d="M140 62 q-12 -4 -12 14 q0 18 12 14 q6 -14 0 -28 z" fill={base} />
        <path d="M62 88 q0 16 24 12" stroke={base} strokeWidth="3" fill="none" />
        <circle cx="87" cy="99" r="3.2" fill={glow} />
        <path d="M62 69 v13 M138 69 v13" stroke={glow} strokeWidth="2.6" strokeLinecap="round" />
      </g>
    );
  }

  if (item.key === "acc-chain") {
    const d = `M${100 - rig.neck - 1} 93 Q${100 - rig.neck} 124 100 127 Q${100 + rig.neck} 124 ${100 + rig.neck + 1} 93`;
    return (
      <g>
        <path d={d} stroke={darken(base, 0.35)} strokeWidth="3.6" fill="none" />
        <path d={d} stroke={base} strokeWidth="2.6" fill="none" strokeDasharray="3.2 1" />
        <path d={d} stroke={lighten(base, 0.65)} strokeWidth="0.8" fill="none" strokeDasharray="1.4 2.8" />
        <Solid rig={rig} d="M100 125 l6 6 l-6 8 l-6 -8 z" fill={base} shade="ball" />
        <circle cx="100" cy="131" r="2" fill={lighten(glow, 0.5)} />
        <Rim d="M106 131 l-6 8" color={accent} />
      </g>
    );
  }

  return extraArt(EXTRA_ACCESSORIES, item, rig, base, glow, accent) ?? <Solid rig={rig} d="M95 130 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 z" fill={base} />;
}

/**
 * Turn an inventory payload into the gear list the renderer draws. Emotes are animations
 * rather than worn items, so they are left out.
 */
export function equippedFrom(
  items: Array<{ id: string; key: string; name: string; slot: CosmeticSlot; color?: string | null; metadata?: { accent?: string } | null }> | undefined,
  loadout: Partial<Record<CosmeticSlot, string>> | undefined,
): EquippedCosmetic[] {
  if (!items?.length || !loadout) return [];
  const byId = new Map(items.map((item) => [item.id, item]));
  return (Object.entries(loadout) as Array<[CosmeticSlot, string | undefined]>)
    .filter(([slot, id]) => slot !== "EMOTE" && Boolean(id))
    .map(([, id]) => byId.get(id as string))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => ({ slot: item.slot, key: item.key, name: item.name, color: item.color, metadata: item.metadata }));
}
