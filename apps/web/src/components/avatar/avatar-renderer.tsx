"use client";

import { useId, type ReactNode } from "react";
import type { AvatarConfig } from "@/lib/api";
import {
  CosmeticAccessoryLayer,
  CosmeticBackLayer,
  CosmeticBackStraps,
  CosmeticBottomLayer,
  CosmeticFaceLayer,
  CosmeticHeadLayer,
  CosmeticShoesLayer,
  CosmeticTopLayer,
  type EquippedCosmetic,
} from "@/components/avatar/cosmetic-layers";
import { darken, lighten, makeRig, mix, Pants, Rim, RigDefs, SIDES, Shoes, Soft, Solid, Top, type Rig } from "@/components/avatar/avatar-rig";

export const defaultAvatarConfig: AvatarConfig = {
  body: "athletic",
  skin: "#d9a577",
  hair: "spiky",
  hairColor: "#22d3ee",
  hairLength: 60,
  eyes: "sharp",
  eyeColor: "#38bdf8",
  face: "focused",
  accessory: "none",
  topColor: "#111318",
  bottomColor: "#1f2937",
  shoeColor: "#2ea4ff",
  accent: "#2ea4ff",
  background: "city",
  outfit: "base",
};

const backgrounds: Record<AvatarConfig["background"], { from: string; to: string; glow: string }> = {
  city: { from: "#0b1220", to: "#1a2a44", glow: "#22d3ee" },
  forge: { from: "#1a1206", to: "#3a2608", glow: "#2ea4ff" },
  void: { from: "#040812", to: "#1b0b2e", glow: "#a855f7" },
  arena: { from: "#0a1410", to: "#123324", glow: "#22c55e" },
};

/** Catalog-space artwork (head, face, back and floating gear) mapped onto the figure. */
const HEAD_FIT = "translate(100 60) scale(0.74 0.72) translate(-100 -70)";

/** Hats that hide the top of the hair, with the height hair starts to show below them. */
const HAT_LINE: Record<string, number> = {
  "head-snapback": 46,
  "head-trail-beanie": 46,
  "head-bucket-hat": 45,
  "head-starweaver-hat": 44,
  "head-vanguard-helm": 80,
};

const HEAD = "M78.5 53 C78.5 37 87 28 100 28 C113 28 121.5 37 121.5 53 C121.5 65 119.5 72 115 77.5 C110 83.5 105 86.5 100 86.5 C95 86.5 90 83.5 85 77.5 C80.5 72 78.5 65 78.5 53 Z";

type Props = {
  config: AvatarConfig;
  size?: number;
  showBackground?: boolean;
  className?: string;
  /** Equipped cosmetics, drawn over the base character in slot order. */
  equipped?: EquippedCosmetic[];
};

/**
 * Layered SVG avatar rendered like a stylised 3D game character: a key light from the upper left, soft ambient
 * occlusion, and a rim light in the accent colour. Everything is driven by the config, so the same component renders
 * the studio preview, profile card, sidebar chip and saved-preset thumbnails.
 */
export function AvatarRenderer({ config, size = 320, showBackground = true, className, equipped }: Props) {
  const uid = `av${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const rig = makeRig(config.body, uid, size);
  const { id, url } = rig;

  const bg = backgrounds[config.background] ?? backgrounds.city;
  const len = Math.max(0, Math.min(100, config.hairLength)) / 100;

  // Skin palette from the chosen tone. Shadows lean warm so no tone turns grey.
  const skin = config.skin;
  const skinLight = lighten(skin, 0.18);
  const skinShadow = mix(darken(skin, 0.22), "#8a2f2a", 0.1);
  const skinDeep = mix(darken(skin, 0.45), "#5a1a1a", 0.15);
  const blush = mix(skin, "#d4524a", 0.45);
  const lip = mix(darken(skin, 0.1), "#b0464f", 0.5);
  const hair = config.hairColor;
  const top = config.topColor;
  const accent = config.accent;

  const gear = new Map((equipped ?? []).map((item) => [item.slot, item]));
  const headGear = gear.get("HEAD");
  const faceGear = gear.get("FACE");
  const topGear = gear.get("TOP");
  const bottomGear = gear.get("BOTTOM");
  const shoeGear = gear.get("SHOES");
  const backGear = gear.get("BACK");
  const accessoryGear = gear.get("ACCESSORY");
  const hatLine = headGear ? HAT_LINE[headGear.key] : undefined;

  const hairProps = { style: config.hair, len, rig, hair, skinShadow };
  const underHat = (node: ReactNode) => (hatLine === undefined ? node : <g clipPath={url("hat")}>{node}</g>);

  return (
    <svg viewBox="0 0 200 320" width={size} height={size * 1.6} className={className} role="img" aria-label="Avatar preview">
      <defs>
        <RigDefs rig={rig} />
        {showBackground ? (
          <>
            <linearGradient id={id("bg")} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={bg.from} />
              <stop offset="100%" stopColor={bg.to} />
            </linearGradient>
            <radialGradient id={id("glow")} cx="50%" cy="86%" r="55%">
              <stop offset="0%" stopColor={bg.glow} stopOpacity="0.45" />
              <stop offset="100%" stopColor={bg.glow} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={id("key")} cx="18%" cy="10%" r="80%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
          </>
        ) : null}
        <radialGradient id={id("skin")} gradientUnits="userSpaceOnUse" cx="92" cy="50" r="42">
          <stop offset="0%" stopColor={skinLight} />
          <stop offset="55%" stopColor={skin} />
          <stop offset="100%" stopColor={skinShadow} />
        </radialGradient>
        <radialGradient id={id("hair")} gradientUnits="userSpaceOnUse" cx="90" cy="34" r="52">
          <stop offset="0%" stopColor={lighten(hair, 0.3)} />
          <stop offset="45%" stopColor={hair} />
          <stop offset="100%" stopColor={darken(hair, 0.5)} />
        </radialGradient>
        <radialGradient id={id("iris")} cx="50%" cy="68%" r="62%">
          <stop offset="0%" stopColor={lighten(config.eyeColor, 0.45)} />
          <stop offset="55%" stopColor={config.eyeColor} />
          <stop offset="100%" stopColor={darken(config.eyeColor, 0.6)} />
        </radialGradient>
        <radialGradient id={id("blush")}>
          <stop offset="0%" stopColor={blush} stopOpacity="0.65" />
          <stop offset="100%" stopColor={blush} stopOpacity="0" />
        </radialGradient>
        {hatLine === undefined ? null : (
          <clipPath id={id("hat")}>
            <rect x="0" y={hatLine} width="200" height={320 - hatLine} />
          </clipPath>
        )}
      </defs>

      {showBackground ? <Backdrop rig={rig} kind={config.background} glow={bg.glow} /> : null}

      {/* Contact shadow under the feet. */}
      <Soft rig={rig} cx={101} cy={278} rx={rig.hip + 24} ry={6} />
      {SIDES.map((s) => (
        <Soft key={s} rig={rig} cx={rig.ankle(s).x + s * 3} cy={277.5} rx={rig.ankle(s).w + 7} ry={3} />
      ))}

      {/* ----- behind the body ----- */}
      {backGear ? (
        <g transform={`translate(100 102) scale(${rig.shoulder / 70 + 0.45} 0.95) translate(-100 -118)`}>
          <CosmeticBackLayer item={backGear} accent={accent} rig={rig} />
        </g>
      ) : null}
      {underHat(<HairBack {...hairProps} />)}

      {/* ----- neck ----- */}
      <Solid rig={rig} d={`M${100 - rig.neck} 74 L${100 - rig.neck} 90 Q${100 - rig.neck - 1} 98 ${100 - rig.neck - 6} 102 L${100 + rig.neck + 6} 102 Q${100 + rig.neck + 1} 98 ${100 + rig.neck} 90 L${100 + rig.neck} 74 Z`} fill={skin} line={0.15} />
      <Soft rig={rig} cx={101} cy={86} rx={rig.neck + 6} ry={8} />

      {/* ----- legs ----- */}
      {bottomGear ? (
        <CosmeticBottomLayer item={bottomGear} accent={accent} skin={skin} rig={rig} />
      ) : (
        <Pants rig={rig} color={config.bottomColor} skin={skin} accent={accent}>
          {rig.detail ? (
            <g fill="none" stroke={lighten(config.bottomColor, 0.28)} strokeWidth="0.6" strokeDasharray="1.6 1.4" opacity="0.7">
              {SIDES.map((s) => (
                <path key={s} d={`M${100 + s * (rig.hip - 3)} 176 Q${100 + s * (rig.hip - 1)} 186 ${100 + s * (rig.hip - 8)} 188 M${rig.legPoint(s, 0.05).p[0]} 188 L${rig.legPoint(s, 0.5).p[0]} 222 L${rig.legPoint(s, 0.98).p[0]} 262`} />
              ))}
            </g>
          ) : null}
        </Pants>
      )}

      {/* ----- shoes ----- */}
      {shoeGear ? (
        <CosmeticShoesLayer item={shoeGear} accent={accent} skin={skin} rig={rig} />
      ) : (
        <Shoes rig={rig} color={config.shoeColor} accent={accent} sole="#e8edf4">
          {(s, x, w) => (
            <>
              <path d={`M${x - s * w} 266 q${s * w} 3 ${s * (w + 4)} -1`} stroke={accent} strokeWidth="1.8" fill="none" strokeLinecap="round" />
              <path d={`M${x - 3} 260 h6 M${x - 2.5 + s} 263 h6`} stroke={lighten(config.shoeColor, 0.7)} strokeWidth="1" strokeLinecap="round" />
            </>
          )}
        </Shoes>
      )}

      {/* ----- torso and arms ----- */}
      {topGear ? (
        <CosmeticTopLayer item={topGear} accent={accent} skin={skin} rig={rig} />
      ) : (
        <BaseHoodie rig={rig} top={top} accent={accent} skin={skin} />
      )}
      {backGear ? <CosmeticBackStraps item={backGear} accent={accent} rig={rig} /> : null}

      {/* ----- hands ----- */}
      {SIDES.map((s) => (
        <Hand key={s} rig={rig} s={s} skin={skin} shadow={skinShadow} accent={accent} />
      ))}

      {/* ----- head ----- */}
      {SIDES.map((s) => (
        <g key={s} transform={`translate(100 0) scale(${s} 1) translate(-100 0)`}>
          <path d="M120 58 C126 54 128 62 125 68 C123.5 72 121 73.5 118.5 72 Z" fill={s === 1 ? skinShadow : skin} />
          <path d="M121.5 61 C124 60.5 124.5 65 122 68.5" stroke={skinDeep} strokeWidth="0.9" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d={HEAD} fill={url("skin")} stroke={skinDeep} strokeOpacity="0.35" strokeWidth="0.6" />
      {/* form shading: far cheek, jaw, forehead and cheek light */}
      <path d="M121.5 53 C121.5 65 119.5 72 115 77.5 C110 83.5 105 86.5 100 86.5 C109 80 116 72 117 58 C118 50 117 43 113 36 C119 40 121.5 46 121.5 53 Z" fill={skinShadow} opacity="0.5" />
      <ellipse cx="88" cy="70" rx="7" ry="4.5" fill={url("blush")} />
      <ellipse cx="112" cy="70" rx="7" ry="4.5" fill={url("blush")} />
      <Soft rig={rig} cx={92} cy={43} rx={11} ry={6} kind="lit" opacity={0.6} />
      <Soft rig={rig} cx={100} cy={82} rx={4} ry={2.2} kind="lit" opacity={0.5} />

      {/* nose: bridge highlight, side shadow, tip and nostrils */}
      <path d="M101.5 60 C102.5 64 104.5 68 102.5 70 C101 70.5 100.5 70 100 70.5 Z" fill={skinShadow} opacity="0.55" />
      <path d="M99 59 L98.7 67" stroke={skinLight} strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />
      <path d="M96.8 69.6 Q98 71.4 100 70.8 Q102 71.4 103.2 69.6" stroke={skinDeep} strokeWidth="0.8" fill="none" strokeLinecap="round" opacity="0.8" />
      <circle cx="99" cy="68.3" r="1" fill="#ffffff" opacity="0.28" />

      <Eyes style={config.eyes} rig={rig} hair={hair} skin={skin} skinShadow={skinShadow} skinDeep={skinDeep} eyeColor={config.eyeColor} />
      <Mouth expression={config.face} lip={lip} skinDeep={skinDeep} />

      {/* hair */}
      {underHat(<Hair {...hairProps} />)}
      {hatLine === undefined || hatLine > 60 ? null : <Soft rig={rig} cx={100} cy={hatLine + 2} rx={22} ry={4} />}

      {/* equipped head, face and accessory gear sit above the hair */}
      {headGear ? <g transform={HEAD_FIT}><CosmeticHeadLayer item={headGear} accent={accent} rig={rig} /></g> : null}
      {faceGear ? <g transform={HEAD_FIT}><CosmeticFaceLayer item={faceGear} accent={accent} rig={rig} /></g> : null}
      {accessoryGear ? <CosmeticAccessoryLayer item={accessoryGear} accent={accent} rig={rig} headFit={HEAD_FIT} /> : null}

      {/* built-in accessories (only when no ACCESSORY cosmetic is equipped) */}
      {accessoryGear ? null : <Accessory kind={config.accessory} accent={accent} rig={rig} top={top} />}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

function Backdrop({ rig, kind, glow }: { rig: Rig; kind: AvatarConfig["background"]; glow: string }) {
  return (
    <>
      <rect width="200" height="320" rx="18" fill={rig.url("bg")} />
      <rect width="200" height="320" rx="18" fill={rig.url("key")} />
      {kind === "city" ? (
        <g opacity="0.4" fill="#0a1222">
          <path d="M8 258 V150 h22 v108 Z M36 258 V118 h20 v140 Z M146 258 V132 h26 v126 Z M178 258 V164 h16 v94 Z" />
          <path d="M14 160 h3 v3 h-3 z M22 180 h3 v3 h-3 z M41 130 h3 v3 h-3 z M48 152 h3 v3 h-3 z M153 146 h3 v3 h-3 z M164 188 h3 v3 h-3 z M183 176 h3 v3 h-3 z" fill={glow} opacity="0.8" />
        </g>
      ) : (
        <path d="M22 36 L60 258 M178 36 L140 258" stroke={glow} strokeWidth="14" opacity="0.05" />
      )}
      <rect width="200" height="320" rx="18" fill={rig.url("glow")} />
      {/* studio floor */}
      <path d="M0 262 Q100 250 200 262 V302 Q200 320 182 320 H18 Q0 320 0 302 Z" fill="#000000" opacity="0.28" />
      <ellipse cx="100" cy="278" rx="74" ry="12" fill={glow} opacity="0.16" />
      <ellipse cx="100" cy="278" rx="60" ry="9" fill="none" stroke={glow} strokeOpacity="0.55" strokeWidth="1.2" />
    </>
  );
}

/** The outfit worn when no TOP item is equipped. */
function BaseHoodie({ rig, top, accent, skin }: { rig: Rig; top: string; accent: string; skin: string }) {
  const { neck, waist, hip } = rig;
  const dark = darken(top, 0.45);
  return (
    <g>
      <Top rig={rig} color={top} skin={skin} accent={accent} cuff={darken(top, 0.2)}>
        {/* kangaroo pocket and ribbed hem */}
        <path d={`M${100 - waist + 7} 157 H${100 + waist - 7} L${100 + waist - 2} 173 H${100 - waist + 2} Z`} fill={lighten(top, 0.06)} stroke={dark} strokeWidth="0.9" />
        <path d={`M${100 - hip - 4} 176 Q100 181 ${100 + hip + 4} 176 V190 H${100 - hip - 4} Z`} fill={darken(top, 0.22)} />
      </Top>
      {/* hood resting on the shoulders */}
      <Solid rig={rig} d={`M${100 - neck - 2} 89 C${100 - neck - 9} 96 ${100 - 8} 111 100 112 C108 111 ${100 + neck + 9} 96 ${100 + neck + 2} 89 C${100 + neck} 100 ${100 - neck} 100 ${100 - neck - 2} 89 Z`} fill={lighten(top, 0.07)} />
      <path d="M96 108 q-1 10 -2.5 18 M104 108 q1 10 2.5 18" stroke={lighten(top, 0.65)} strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <circle cx="93.4" cy="127.5" r="1.5" fill={accent} />
      <circle cx="106.6" cy="127.5" r="1.5" fill={accent} />
      {/* chest emblem */}
      <path d="M93 132 l7 11 l7 -11 l-3.2 0 l-3.8 6 l-3.8 -6 z" fill={accent} />
    </g>
  );
}

/** A relaxed hand: curled fingers with the thumb toward the body. */
function Hand({ rig, s, skin, shadow, accent }: { rig: Rig; s: -1 | 1; skin: string; shadow: string; accent: string }) {
  const wrist = rig.wrist(s);
  const scale = 0.45 + rig.wrist(s).w / 8;
  return (
    <g transform={`translate(${wrist.x} ${wrist.y}) rotate(${wrist.angle}) scale(${s * scale} ${scale})`}>
      <Solid rig={rig} d="M-4.6 -0.5 C-6 3 -6.2 9 -4.6 12.5 C-3 16 2.5 16.6 4.6 13 C6.4 10 6 4 4.6 -0.5 Z" fill={skin} />
      {rig.detail ? <path d="M-2 8.5 q-0.2 4 0.4 6.2 M1 8.8 q0 4 0.2 6.4 M3.6 8 q0.2 3 -0.4 5.4" stroke={shadow} strokeWidth="0.7" fill="none" strokeLinecap="round" /> : null}
      <Solid rig={rig} d="M-4.4 1 C-7.6 3 -8.4 8.4 -6.6 10.6 C-4.8 12 -3.6 9.6 -3.4 7.6 L-2 4 Z" fill={skin} />
      {s === 1 ? <Rim d="M4.6 -0.5 C6 4 6.4 10 4.6 13" color={accent} /> : null}
    </g>
  );
}

function Eyes({ style, rig, hair, skin, skinShadow, skinDeep, eyeColor }: { style: AvatarConfig["eyes"]; rig: Rig; hair: string; skin: string; skinShadow: string; skinDeep: string; eyeColor: string }) {
  const brow = mix(darken(hair, 0.45), skinDeep, 0.3);
  if (style === "visor") {
    return (
      <g>
        <path d="M78 55 Q100 50 122 55 L120.5 66 Q110 69 100 66.5 Q90 69 79.5 66 Z" fill="#0b1220" />
        <path d="M80 56.5 Q100 52.5 120 56.5 L119 64.5 Q110 67 100 64.5 Q90 67 81 64.5 Z" fill={rig.url("iris")} />
        <path d="M80 56.5 Q100 52.5 120 56.5 L119 64.5 Q110 67 100 64.5 Q90 67 81 64.5 Z" fill={rig.url("vol")} />
        <path d="M84 58 Q95 55.5 104 56 M108 57 l6 0.6" stroke="#ffffff" strokeWidth="1.2" opacity="0.7" fill="none" strokeLinecap="round" />
        <path d="M84 62 h10" stroke={lighten(eyeColor, 0.6)} strokeWidth="0.7" opacity="0.8" />
      </g>
    );
  }
  const open = style === "round" ? 4.8 : style === "calm" ? 2.8 : 3.8; // lid opening
  const tilt = style === "sharp" ? 1.4 : 0;
  return (
    <g>
      {SIDES.map((side) => {
        const ex = 100 + side * 10.5;
        const ey = 61;
        const inner = ex - side * 6.6;
        const outer = ex + side * 6.8;
        const lid = `M${inner} ${ey + 0.3} C${inner + side * 2.5} ${ey - open} ${outer - side * 3.5} ${ey - open - tilt * 0.6} ${outer} ${ey - tilt}`;
        const almond = `${lid} C${outer - side * 3} ${ey + open * 0.85} ${inner + side * 3} ${ey + open * 0.95} ${inner} ${ey + 0.3} Z`;
        const clip = `eye${side}`;
        return (
          <g key={side}>
            <Soft rig={rig} cx={ex} cy={ey - 2} rx={9.5} ry={6.5} opacity={0.35} />
            <path d={almond} fill="#fbf7f4" />
            <clipPath id={rig.id(clip)}>
              <path d={almond} />
            </clipPath>
            <g clipPath={rig.url(clip)}>
              <circle cx={ex - side * 0.4} cy={ey} r="3.9" fill={rig.url("iris")} stroke={darken(eyeColor, 0.7)} strokeWidth="0.6" />
              <circle cx={ex - side * 0.4} cy={ey} r="1.8" fill="#05070c" />
              <path d={`${lid} L${outer} ${ey - 9} L${inner} ${ey - 9} Z`} fill="#1a0f10" opacity="0.28" transform="translate(0 1.6)" />
              <circle cx={ex - side * 0.4 - 1.4} cy={ey - 1.3} r="1.15" fill="#ffffff" />
              <circle cx={ex - side * 0.4 + 1.5} cy={ey + 1.6} r="0.55" fill="#ffffff" opacity="0.8" />
            </g>
            {style === "calm" ? (
              <path d={`${lid} C${outer - side * 3} ${ey - open * 0.55} ${inner + side * 3} ${ey - open * 0.45} ${inner} ${ey + 0.3} Z`} fill={skin} />
            ) : null}
            {/* lash line, outer lashes, crease and lower lid */}
            <path d={style === "calm" ? `M${inner} ${ey + 0.3} C${inner + side * 3} ${ey - open * 0.5} ${outer - side * 3} ${ey - open * 0.6} ${outer} ${ey - tilt}` : lid} stroke="#1c1012" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <path d={`M${outer} ${ey - tilt} l${side * 1.8} -1.3`} stroke="#1c1012" strokeWidth="1" strokeLinecap="round" />
            <path d={`M${inner + side * 1.2} ${ey - open - 0.6} Q${ex} ${ey - open - 3} ${outer} ${ey - tilt - 2.6}`} stroke={skinDeep} strokeWidth="0.55" fill="none" opacity="0.6" />
            <path d={`M${inner + side * 2} ${ey + open * 0.72} Q${ex} ${ey + open * 0.95} ${outer - side * 1.5} ${ey + open * 0.35 - tilt * 0.5}`} stroke={skinShadow} strokeWidth="0.7" fill="none" strokeLinecap="round" />
            {/* brow */}
            <path
              d={
                style === "sharp"
                  ? `M${inner - side * 0.5} ${ey - 6} Q${ex} ${ey - 9.4} ${outer + side * 1.4} ${ey - 10.6} Q${ex + side} ${ey - 7.6} ${inner - side * 0.5} ${ey - 6} Z`
                  : `M${inner - side * 0.5} ${ey - 7.4} Q${ex} ${ey - 11.6} ${outer + side * 1.4} ${ey - 8.4} Q${ex} ${ey - 9} ${inner - side * 0.5} ${ey - 7.4} Z`
              }
              fill={brow}
              stroke={brow}
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </g>
        );
      })}
    </g>
  );
}

function Mouth({ expression, lip, skinDeep }: { expression: AvatarConfig["face"]; lip: string; skinDeep: string }) {
  if (expression === "grin") {
    return (
      <g>
        <path d="M91.5 74 Q100 76.5 108.5 74 Q106.5 82 100 82.3 Q93.5 82 91.5 74 Z" fill="#3b0f14" />
        <path d="M92.8 74.6 Q100 76.8 107.2 74.6 L106.4 76.8 Q100 78.6 93.6 76.8 Z" fill="#fbf8f3" />
        <path d="M95.5 80.6 Q100 78 104.5 80.6 Q100 82.6 95.5 80.6 Z" fill="#c2545c" />
        <path d="M91.5 74 Q100 76.5 108.5 74 Q106.5 82 100 82.3 Q93.5 82 91.5 74 Z" fill="none" stroke={lip} strokeWidth="1.2" />
        <path d="M90.4 72.8 q-0.8 0.8 -0.3 2.2 M109.6 72.8 q0.8 0.8 0.3 2.2" stroke={skinDeep} strokeWidth="0.6" fill="none" />
      </g>
    );
  }
  const curl = expression === "smirk" ? 1.6 : 0;
  const down = expression === "focused" ? 0.7 : expression === "neutral" ? 0 : -0.4;
  const line = `M93 ${75.4 + down} Q96.5 ${76.2} 100 ${75.8} Q103.5 ${76.2} 107 ${75.4 + down - curl}`;
  return (
    <g>
      <path d={`M93 ${75.4 + down} Q96.8 73 98.6 73.4 Q100 74.2 101.4 73.4 Q103.4 ${73 - curl * 0.5} 107 ${75.4 + down - curl} Q103.5 76.2 100 75.8 Q96.5 76.2 93 ${75.4 + down} Z`} fill={darken(lip, 0.12)} />
      <path d={`${line} Q103.5 ${80 - curl * 0.4} 100 80 Q96.5 80 93 ${75.4 + down} Z`} fill={lighten(lip, 0.1)} />
      <path d={line} stroke={darken(lip, 0.55)} strokeWidth="0.9" fill="none" strokeLinecap="round" />
      <path d="M97.6 78 q2.4 0.8 4.8 0" stroke="#ffffff" strokeWidth="0.8" opacity="0.45" fill="none" strokeLinecap="round" />
      <path d="M97 82 Q100 83 103 82" stroke={skinDeep} strokeWidth="0.8" opacity="0.4" fill="none" strokeLinecap="round" />
      {expression === "smirk" ? <path d="M107.4 72.8 q1.4 0.4 1.4 2" stroke={skinDeep} strokeWidth="0.7" fill="none" /> : null}
    </g>
  );
}

type HairProps = { style: AvatarConfig["hair"]; len: number; rig: Rig; hair: string; skinShadow: string };

const CAP = "M76.5 60 C73.5 37 85 22.5 100 22.5 C115 22.5 126.5 37 123.5 60 C122 53 120.5 49 118 46.5 C113 42 108 41 103 40.5 C98 44 91 44 86 45.5 C81 48 78.5 53 76.5 60 Z";

/** The mass of long hair and the back of curls, which fall behind the shoulders. */
function HairBack({ style, len, rig, hair }: HairProps) {
  if (style !== "long") return null;
  const end = 104 + len * 62;
  const d = `M78 42 C66 ${58 + len * 24} 72 ${82 + len * 40} 66 ${end - 8} Q76 ${end + 6} 84 ${end - 4} Q92 ${end + 8} 100 ${end - 2} Q108 ${end + 8} 116 ${end - 4} Q124 ${end + 6} 134 ${end - 8} C128 ${82 + len * 40} 134 ${58 + len * 24} 122 42 Z`;
  return (
    <g>
      <Solid rig={rig} d={d} fill={darken(hair, 0.3)} />
      <Soft rig={rig} cx={100} cy={96} rx={26} ry={26} />
      {rig.detail ? <path d={`M76 60 C74 80 76 ${end - 30} 73 ${end - 8} M124 60 C126 80 124 ${end - 30} 127 ${end - 8} M84 80 C82 ${end - 30} 86 ${end - 16} 84 ${end - 6} M116 80 C118 ${end - 30} 114 ${end - 16} 116 ${end - 6}`} stroke={darken(hair, 0.55)} strokeWidth="0.9" fill="none" opacity="0.8" /> : null}
    </g>
  );
}

function Hair({ style, len, rig, hair, skinShadow }: HairProps) {
  const fill = rig.url("hair");
  const light = lighten(hair, 0.55);
  const dark = darken(hair, 0.55);
  const edge = { fill, stroke: dark, strokeWidth: 0.8, strokeLinejoin: "round" as const };
  // Shadow the hair casts on the forehead.
  const fringeShadow = <path d="M80 54 C85 45 93 46 100 45 C108 41.5 115 45 120 54 C114 49.5 107 48 101 49.5 C94 51.5 85 49.5 80 54 Z" fill={skinShadow} opacity="0.55" />;
  // Sheen band across the crown.
  const sheen = <path d="M82.5 40 C87 30 96 27 103 28 C96 30.5 89 34 85.5 41.5 Z M108 29.5 C113 31.5 116 35 117.5 39 C114 35.5 111 33 107 31.5 Z" fill={light} opacity="0.55" />;
  const strands = rig.detail ? (
    <g fill="none" strokeLinecap="round">
      <path d="M81 49 C83 37 91 28 101 26 M88 44 C92 34 99 29 108 28.5 M102 40 C107 33 113 32 118 40 M112 41 C116 42 120 47 121.5 54" stroke={dark} strokeWidth="0.7" opacity="0.7" />
      <path d="M86 40 C90 32 96 28 103 27 M96 39 C100 33 105 31 111 32" stroke={light} strokeWidth="0.7" opacity="0.6" />
    </g>
  ) : null;

  switch (style) {
    case "none":
      return <Soft rig={rig} cx={93} cy={36} rx={11} ry={6} kind="lit" />;
    case "buzz":
      return (
        <g>
          <path d={CAP} fill={hair} opacity="0.55" />
          <path d={CAP} fill={rig.url("ball")} opacity="0.8" />
          {rig.detail ? <path d="M84 40 h.1 M90 33 h.1 M97 30 h.1 M105 31 h.1 M112 35 h.1 M117 43 h.1 M93 38 h.1 M101 36 h.1 M109 39 h.1 M86 34 h.1 M100 26 h.1 M80 49 h.1 M120 50 h.1" stroke={dark} strokeWidth="1.6" strokeLinecap="round" /> : null}
        </g>
      );
    case "fade":
      return (
        <g>
          {fringeShadow}
          <path d="M80 56 C77 46 80 36 87 31 L88 44 C84 46 81 50 80 56 Z M120 56 C123 46 120 36 113 31 L112 41 C116 44 119 49 120 56 Z" fill={hair} opacity="0.45" />
          <path d="M82 44 C80 29 91 19 104 20 C116 21 123 31 119 46 C114 41 108 40.5 102 40 C95 43 88 42 82 44 Z" {...edge} />
          {sheen}
          {rig.detail ? <path d="M85 40 C88 30 97 24 108 23 M93 40 C97 31 105 26 114 28 M103 39 C108 33 113 32 118 36" stroke={dark} strokeWidth="0.9" fill="none" opacity="0.7" strokeLinecap="round" /> : null}
        </g>
      );
    case "bun": {
      const r = 7 + len * 5;
      return (
        <g>
          {fringeShadow}
          <circle cx="100" cy={24 - r * 0.45} r={r} {...edge} />
          <circle cx="100" cy={24 - r * 0.45} r={r} fill={rig.url("ball")} />
          <path d={`M${100 - r * 0.6} ${24 - r * 0.3} q${r * 0.2} ${-r} ${r} ${-r * 0.7} M${100 - r * 0.3} ${24 - r * 0.1} q${r * 0.7} ${-r * 0.1} ${r * 0.8} ${-r * 0.7}`} stroke={dark} strokeWidth="0.8" fill="none" opacity="0.8" />
          <path d={CAP} {...edge} />
          {sheen}
          <path d="M82 50 C85 38 93 28 100 24 M118 50 C115 38 107 28 100 24 M90 45 C92 37 96 29 100 25 M110 43 C108 35 104 29 100 25" stroke={dark} strokeWidth="0.7" fill="none" opacity="0.7" />
          <path d="M80 52 C78 60 80 66 82 70 M120 52 C122 60 120 66 118 70" stroke={hair} strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </g>
      );
    }
    case "mohawk": {
      const h = 11 + len * 17;
      return (
        <g>
          <path d={CAP} fill={hair} opacity="0.28" />
          <path d={`M90 44 C87 ${34 - h * 0.3} 90 ${28 - h} 97 ${25 - h} L98 ${31 - h} L104 ${22 - h} L104.5 ${29 - h} L110 ${27 - h} C114 ${33 - h * 0.6} 113 ${36 - h * 0.2} 110 44 C105 40.5 95 40.5 90 44 Z`} {...edge} />
          <path d={`M95 41 C93 ${34 - h * 0.4} 95 ${30 - h * 0.8} 98 ${31 - h} M102 40 C101 ${33 - h * 0.4} 102 ${28 - h * 0.8} 104 ${24 - h} M107 41 C109 ${35 - h * 0.4} 108 ${31 - h * 0.7} 108 ${29 - h * 0.7}`} stroke={dark} strokeWidth="0.9" fill="none" opacity="0.8" />
          <path d={`M93 39 C91.5 ${34 - h * 0.4} 93 ${30 - h * 0.7} 96 ${28 - h}`} stroke={light} strokeWidth="1.3" fill="none" opacity="0.7" strokeLinecap="round" />
        </g>
      );
    }
    case "curls": {
      const drop = 3 + len * 16;
      const curls: Array<[number, number, number]> = [
        [80, 48, 6.5], [83, 38, 7], [91, 30, 7.5], [101, 27, 8], [111, 30, 7.5], [118, 38, 7], [121, 48, 6.5],
        [89, 40, 5.5], [99, 37, 6], [110, 40, 5.5],
        [78, 57 + drop * 0.4, 5.5], [122, 57 + drop * 0.4, 5.5], [78.5, 63 + drop, 4.8], [121.5, 63 + drop, 4.8],
      ];
      return (
        <g>
          {fringeShadow}
          <path d={CAP} fill={darken(hair, 0.35)} />
          {curls.map(([x, y, r], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={r} {...edge} strokeWidth={0.5} />
              <circle cx={x} cy={y} r={r} fill={rig.url("ball")} />
              <path d={`M${x - r * 0.55} ${y + r * 0.15} a${r * 0.55} ${r * 0.55} 0 1 1 ${r * 0.9} ${r * 0.35}`} stroke={dark} strokeWidth="0.7" fill="none" opacity="0.7" />
              {rig.detail ? <path d={`M${x - r * 0.6} ${y - r * 0.25} q${r * 0.2} ${-r * 0.45} ${r * 0.65} ${-r * 0.5}`} stroke={light} strokeWidth="0.9" fill="none" opacity="0.7" strokeLinecap="round" /> : null}
            </g>
          ))}
        </g>
      );
    }
    case "long": {
      const tip = 96 + len * 34;
      return (
        <g>
          {fringeShadow}
          <path d={CAP} {...edge} />
          {/* side-swept fringe and locks framing the face */}
          <path d={`M97 27 C84 29 76 40 76 58 C76 72 79 84 74 ${tip} C82 ${tip - 8} 85 84 83 70 C82 58 86 48 96 43 C100 40 101 34 97 27 Z`} {...edge} />
          <path d={`M97 27 C114 26 125 40 124 58 C124 72 121 84 126 ${tip} C118 ${tip - 8} 115 84 117 70 C118 60 115 50 110 46 C106 43 99 40 97 27 Z`} {...edge} />
          {sheen}
          {strands}
          {rig.detail ? <path d={`M80 60 C80 76 81 86 77 ${tip - 6} M120 60 C120 76 119 86 123 ${tip - 6}`} stroke={light} strokeWidth="0.8" fill="none" opacity="0.55" /> : null}
        </g>
      );
    }
    case "spiky":
    default: {
      const h = len * 12;
      return (
        <g>
          {fringeShadow}
          <path d={`M76.5 60 C74 50 72 44 ${70 - h * 0.4} ${38 - h * 0.3} L80 36 L${74 - h * 0.3} ${22 - h * 0.7} L89 27 L${89 - h * 0.1} ${12 - h} L101 23 L${108 + h * 0.2} ${10 - h} L112 25 L${126 + h * 0.3} ${19 - h * 0.7} L120 36 L${132 + h * 0.4} ${37 - h * 0.3} C127 44 125 50 123.5 60 C122 52 120 48 116 45 L112 50 L108 41 L103 47 L99 41 L93 49 L91 43 L84 51 L83.5 47 C80 51 78 55 76.5 60 Z`} {...edge} />
          <path d={`M82 42 L${77 - h * 0.3} ${27 - h * 0.6} L90 33 L${91 - h * 0.1} ${17 - h * 0.9} L100 29 L97 31 C92 33 86 37 82 42 Z M104 27 L${108 + h * 0.2} ${14 - h} L110 30 Z M115 31 L${123 + h * 0.3} ${23 - h * 0.6} L118 36 Z`} fill={light} opacity="0.45" />
          {rig.detail ? <path d={`M86 45 C84 36 82 30 ${77 - h * 0.3} ${25 - h * 0.6} M95 41 C93 32 91 22 ${90 - h * 0.1} ${15 - h} M105 40 C105 30 106 20 ${107 + h * 0.2} ${13 - h} M113 43 C115 34 118 28 ${123 + h * 0.3} ${22 - h * 0.7}`} stroke={dark} strokeWidth="0.8" fill="none" opacity="0.6" strokeLinecap="round" /> : null}
        </g>
      );
    }
  }
}

function Accessory({ kind, accent, rig, top }: { kind: AvatarConfig["accessory"]; accent: string; rig: Rig; top: string }) {
  switch (kind) {
    case "shades":
      return (
        <g>
          <Solid rig={rig} d="M81 57 Q90 54.5 98 57 Q98 66.5 90 67.5 Q82 66.5 81 57 Z" fill="#111a2c" line={0.8} />
          <Solid rig={rig} d="M102 57 Q110 54.5 119 57 Q118 66.5 110 67.5 Q102 66.5 102 57 Z" fill="#111a2c" line={0.8} />
          <path d="M81 57 Q90 54.5 98 57 M102 57 Q110 54.5 119 57 M98 58 Q100 56.5 102 58 M81 57.5 L77 59 M119 57.5 L123 59" stroke="#0b0f19" strokeWidth="1.4" fill="none" />
          <path d="M84 59.5 l6 -1.6 M105 59.5 l6 -1.6" stroke="#ffffff" strokeWidth="1.3" opacity="0.6" strokeLinecap="round" />
          <path d="M85 64.5 Q90 66 95 63.5" stroke={accent} strokeWidth="0.8" opacity="0.7" fill="none" />
        </g>
      );
    case "headset":
      return (
        <g>
          <path d="M77 60 C72 28 85 19 100 19 C115 19 128 28 123 60" stroke="#111827" strokeWidth="4" fill="none" />
          <path d="M79 42 C83 27 90 21.5 100 21.5 C108 21.5 115 25 119 33" stroke="#475569" strokeWidth="1.2" fill="none" />
          {SIDES.map((s) => (
            <g key={s}>
              <Solid rig={rig} d={`M${100 + s * 21} 56 q${s * 8} -2 ${s * 8} 9 q0 10 ${-s * 8} 9 z`} fill="#1f2937" />
              <path d={`M${100 + s * 26} 60 v10`} stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
            </g>
          ))}
          <path d="M76 71 C77 79 84 82 91 80" stroke="#111827" strokeWidth="1.8" fill="none" />
          <ellipse cx="92" cy="79.5" rx="2.8" ry="2.2" fill="#111827" />
        </g>
      );
    case "mask":
      return (
        <g>
          <Solid rig={rig} d="M81.5 69 Q100 63 118.5 69 L116 78 Q109 88 100 89 Q91 88 84 78 Z" fill={darken(top, 0.1)} />
          <path d="M85 73 Q100 69 115 73 M86 77.5 Q100 74 114 77.5 M90 83 Q100 80 110 83" stroke={darken(top, 0.5)} strokeWidth="0.8" fill="none" opacity="0.8" />
          <path d="M100 66 v20" stroke={lighten(top, 0.25)} strokeWidth="0.6" opacity="0.6" />
          <path d="M82 69 L78.5 62 M118 69 L121.5 62" stroke={darken(top, 0.3)} strokeWidth="1.1" />
        </g>
      );
    case "bandana":
      return (
        <g>
          <Solid rig={rig} d="M78 45 Q100 35 122 45 L122.5 52 Q100 43 77.5 52 Z" fill={accent} />
          <path d="M80 47 Q100 38.5 120 47" stroke={darken(accent, 0.35)} strokeWidth="0.6" fill="none" />
          <Solid rig={rig} d="M121 47 L131 53 L127 55 L130 62 L122 55 Z" fill={darken(accent, 0.1)} />
        </g>
      );
    default:
      return null;
  }
}
