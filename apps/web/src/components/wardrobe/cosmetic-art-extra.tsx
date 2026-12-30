import type { ReactNode } from "react";

/**
 * Card artwork for catalog items that need their own silhouette, keyed by catalog key. Drawn in the same 120x120
 * space and inside the same gradient group as CosmeticArt, so shapes without a fill pick up the item's colour.
 */

export type ArtPaint = { base: string; accent: string; shine: string; dark: string };

const TEE = "M44 40 L60 34 L76 40 L96 50 L88 68 L80 64 L80 100 L40 100 L40 64 L32 68 L24 50 Z";
const PANTS = "M40 24 L80 24 L84 60 L78 104 L64 104 L60 62 L56 104 L42 104 L36 60 Z";
const SOLE = "M22 86 Q60 92 98 86 L98 92 Q60 98 22 92 Z";
const BOOT = "M30 26 L56 26 L58 58 L74 66 Q96 68 98 84 L98 88 L30 88 Z";

/** A stick figure for an emote card: the pose is the path of the arms and legs. */
function figure({ base, accent }: ArtPaint, limbs: string, extra?: ReactNode) {
  return (
    <>
      <circle cx="60" cy="30" r="11" />
      <path d={`M60 41 L60 72 ${limbs}`} stroke={base} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={`M60 41 L60 72 ${limbs}`} stroke="#fff" strokeOpacity="0.3" strokeWidth="2" strokeLinecap="round" fill="none" />
      <g stroke={accent} strokeWidth="3" strokeLinecap="round" fill="none">{extra}</g>
    </>
  );
}

export const EXTRA_ART: Record<string, (paint: ArtPaint) => ReactNode> = {
  "top-circuit-hoodie": ({ accent, shine }) => (
    <>
      <path d="M40 34 Q60 14 80 34 L76 44 Q60 36 44 44 Z" />
      <path d={TEE} />
      <path d="M44 40 L60 34 L76 40 L80 52 L60 46 L40 52 Z" fill={shine} stroke="none" />
      <path d="M48 98 V80 L56 72 V60 M72 98 V86 L66 80 V62 M40 58 L30 58" stroke={accent} strokeWidth="2" fill="none" />
      <g fill={accent} stroke="none"><circle cx="56" cy="59" r="3" /><circle cx="66" cy="61" r="3" /></g>
    </>
  ),
  "top-basecamp-flannel": ({ accent, dark }) => (
    <>
      <path d={TEE} />
      <path d="M40 66 H80 M40 82 H80 M50 44 V100 M70 44 V100" stroke={dark} strokeWidth="6" strokeOpacity="0.7" fill="none" />
      <path d="M40 74 H80 M40 90 H80 M45 46 V100 M75 46 V100" stroke={accent} strokeWidth="1" fill="none" />
      <path d="M50 37 L60 50 L70 37 L60 34 Z" fill={dark} />
      <g fill={accent} stroke="none"><circle cx="60" cy="62" r="2" /><circle cx="60" cy="76" r="2" /><circle cx="60" cy="90" r="2" /></g>
    </>
  ),
  "top-stripe-polo": ({ accent }) => (
    <>
      <path d={TEE} />
      <rect x="41" y="66" width="38" height="10" fill={accent} stroke="none" />
      <path d="M46 39 L60 50 L74 39 L68 34 L60 40 L52 34 Z" fill={accent} />
      <path d="M60 50 V62" stroke={accent} strokeWidth="2" fill="none" />
    </>
  ),
  "top-arena-tank": ({ accent, shine }) => (
    <>
      <path d="M42 30 L50 30 Q60 52 70 30 L78 30 Q76 52 86 60 L86 102 L34 102 L34 60 Q44 52 42 30 Z" />
      <path d="M36 62 L84 62 L84 72 L36 72 Z" fill={shine} stroke="none" />
      <path d="M50 30 Q60 52 70 30 M34 92 H86" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "top-varsity-bomber": ({ accent, dark }) => (
    <>
      <path d={TEE} />
      <path d="M44 40 L24 50 L32 68 L40 64 Z M76 40 L96 50 L88 68 L80 64 Z" fill={accent} />
      <rect x="40" y="92" width="40" height="9" fill={dark} />
      <path d="M46 93 V100 M54 93 V100 M62 93 V100 M70 93 V100" stroke={accent} strokeWidth="1.5" fill="none" />
      <path d="M60 40 V92" stroke={accent} strokeWidth="2" fill="none" />
      <circle cx="49" cy="62" r="7" fill={accent} stroke="none" />
    </>
  ),
  "top-frostline-puffer": ({ accent, dark, shine }) => (
    <>
      <path d="M46 26 H74 L76 42 H44 Z" />
      <path d="M44 40 H76 L98 52 L90 82 L80 76 L82 102 H38 L40 76 L30 82 L22 52 Z" />
      <path d="M39 56 Q60 62 81 56 M39 72 Q60 78 81 72 M39 88 Q60 94 81 88 M26 62 L38 68 M94 62 L82 68" stroke={dark} strokeWidth="2.5" fill="none" />
      <path d="M40 44 Q60 50 80 44 L80 52 Q60 58 40 52 Z" fill={shine} stroke="none" />
      <path d="M60 28 V100" stroke={accent} strokeWidth="2.5" fill="none" />
    </>
  ),
  "top-ember-vest": ({ accent, dark }) => (
    <>
      <path d="M38 34 L52 30 L60 40 L68 30 L82 34 L86 66 L76 100 H44 L34 66 Z" />
      <path d="M20 40 L40 30 L44 50 L24 58 Z M100 40 L80 30 L76 50 L96 58 Z" fill={dark} />
      <path d="M38 66 L60 76 L82 66 M42 82 L60 90 L78 82" stroke={dark} strokeWidth="3" fill="none" />
      <path d="M60 46 L70 58 L60 72 L50 58 Z" fill={accent} />
      <path d="M22 44 L40 36 M98 44 L80 36" stroke={accent} strokeWidth="2.5" fill="none" />
    </>
  ),
  "top-aurora-robe": ({ accent, shine }) => (
    <>
      <path d="M46 24 L60 20 L74 24 L86 40 L104 76 L86 82 L80 66 L94 108 H26 L40 66 L34 82 L16 76 L34 40 Z" />
      <path d="M46 24 L60 56 L74 24 L60 20 Z" fill={shine} stroke="none" />
      <path d="M32 100 Q48 70 58 88 T88 76" stroke={accent} strokeWidth="4" fill="none" />
      <path d="M36 108 Q54 86 66 100 T90 92" stroke="#c084fc" strokeWidth="3" fill="none" />
      <path d="M46 24 L60 56 L74 24" stroke={accent} strokeWidth="2.5" fill="none" />
    </>
  ),
  "bottom-street-denim": ({ accent, shine }) => (
    <>
      <path d={PANTS} />
      <path d="M40 24 L80 24 L82 40 L38 40 Z" fill={shine} stroke="none" />
      <path d="M40 32 H80 M60 32 V60 M44 34 Q44 46 54 44 M76 34 Q76 46 66 44 M42 98 H56 M64 98 H78" stroke={accent} strokeWidth="1.5" strokeDasharray="3 2" fill="none" />
      <circle cx="60" cy="28" r="2.5" fill={accent} stroke="none" />
    </>
  ),
  "bottom-court-shorts": ({ accent, shine }) => (
    <>
      <path d="M36 34 H84 L92 84 L66 88 L60 62 L54 88 L28 84 Z" />
      <path d="M36 34 H84 L85 44 H35 Z" fill={shine} stroke="none" />
      <path d="M40 46 L34 82 M80 46 L86 82" stroke={accent} strokeWidth="5" fill="none" />
      <path d="M55 40 L52 54 M65 40 L68 54" stroke={accent} strokeWidth="2" fill="none" />
    </>
  ),
  "bottom-trail-cargo": ({ accent, dark }) => (
    <>
      <path d={PANTS} />
      <g fill={dark}><rect x="32" y="56" width="18" height="20" rx="2" /><rect x="70" y="56" width="18" height="20" rx="2" /></g>
      <path d="M32 56 H50 V62 H32 Z M70 56 H88 V62 H70 Z" fill={accent} />
      <path d="M40 34 H80 M42 98 H56 M64 98 H78" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "bottom-camo-fatigues": ({ accent }) => (
    <>
      <path d={PANTS} />
      <path d="M44 30 q12 -4 12 8 q-2 10 -14 6 Z M66 46 q14 -2 12 10 q-10 10 -16 0 Z M42 68 q14 2 10 14 q-8 6 -12 -2 Z M66 80 q12 -4 10 12 q-8 8 -12 0 Z" fill={accent} stroke="none" />
      <path d="M62 28 q10 0 12 8 q-8 8 -14 0 Z M44 90 q8 -4 10 6 l-10 4 Z" fill="#a16207" stroke="none" />
    </>
  ),
  "bottom-circuit-tights": ({ accent }) => (
    <>
      <path d="M42 22 H78 L80 56 L72 106 H64 L60 58 L56 106 H48 L40 56 Z" />
      <path d="M46 24 V48 L52 56 V100 M74 24 V40 L68 48 V100 M46 70 H52 M68 76 H74" stroke={accent} strokeWidth="2" fill="none" />
      <g fill={accent} stroke="none"><circle cx="46" cy="70" r="2.5" /><circle cx="74" cy="76" r="2.5" /><circle cx="52" cy="100" r="2.5" /><circle cx="68" cy="100" r="2.5" /></g>
    </>
  ),
  "bottom-ember-greaves": ({ accent, dark }) => (
    <>
      <path d={PANTS} />
      <path d="M36 60 L48 52 L58 62 L55 92 L48 98 L40 92 Z M84 60 L72 52 L62 62 L65 92 L72 98 L80 92 Z" fill={dark} />
      <path d="M38 62 L48 70 L57 64 M82 62 L72 70 L63 64 M48 72 V92 M72 72 V92 M40 34 H80" stroke={accent} strokeWidth="2.5" fill="none" />
    </>
  ),
  "shoes-canvas-lows": ({ accent }) => (
    <>
      <path d="M22 80 L26 62 Q40 58 50 66 L70 70 Q94 72 98 82 L98 86 Q60 92 22 86 Z" />
      <path d={SOLE} fill={accent} />
      <path d="M46 66 L56 74 M54 66 L48 74 M58 69 L68 77 M66 70 L60 76" stroke={accent} strokeWidth="2" fill="none" />
      <path d="M80 74 Q76 82 80 87" stroke={accent} strokeWidth="2" fill="none" />
    </>
  ),
  "shoes-pool-slides": ({ accent, dark }) => (
    <>
      <path d="M16 78 Q18 70 30 72 L96 76 Q108 80 104 90 Q60 100 18 90 Z" />
      <path d="M38 73 Q50 44 74 50 Q86 60 84 76 L72 75 Q70 62 62 62 Q52 62 52 74 Z" fill={dark} />
      <path d="M46 66 Q56 52 74 56 M20 86 Q60 94 102 86" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "shoes-trail-boots": ({ accent, dark }) => (
    <>
      <path d={BOOT} />
      <path d="M26 86 H100 V96 H92 L88 92 L80 96 L72 92 L64 96 L56 92 L48 96 L40 92 L34 96 H26 Z" fill={dark} />
      <path d="M32 26 H56 V34 H32 Z" fill={dark} />
      <path d="M46 42 L58 48 M46 52 L58 58 M58 62 L68 68" stroke={accent} strokeWidth="2.5" fill="none" />
    </>
  ),
  "shoes-neon-hightops": ({ accent, shine }) => (
    <>
      <path d="M26 36 Q42 30 54 38 L58 60 L76 66 Q96 70 98 80 L98 86 Q60 92 24 86 Z" />
      <path d={SOLE} fill="#f8fafc" />
      <path d="M26 36 Q42 30 54 38 L55 46 Q42 40 27 46 Z" fill={shine} stroke="none" />
      <path d="M28 48 Q42 42 55 48 M30 78 Q54 62 78 72 M44 56 L56 58 M46 64 L60 64" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "shoes-hover-soles": ({ accent }) => (
    <>
      <path d="M22 64 L30 38 Q44 34 54 42 L70 50 Q92 52 98 64 L98 70 Q60 76 22 70 Z" />
      <path d="M42 46 L54 46 M50 54 L64 54" stroke={accent} strokeWidth="2.5" fill="none" />
      <g stroke={accent} fill="none"><ellipse cx="60" cy="80" rx="38" ry="5" strokeWidth="3" /><ellipse cx="60" cy="92" rx="28" ry="4" strokeWidth="2" opacity="0.7" /><ellipse cx="60" cy="102" rx="16" ry="3" strokeWidth="1.5" opacity="0.4" /></g>
    </>
  ),
  "shoes-inferno-stompers": ({ accent, dark }) => (
    <>
      <path d={BOOT} />
      <path d="M26 86 H100 V98 H26 Z" fill={dark} />
      <path d="M30 86 Q32 66 40 74 Q42 54 50 70 Q58 58 60 76 Q68 66 72 80 Q82 72 86 86 Z" fill={accent} stroke="none" />
      <path d="M30 34 H56 M30 44 H57" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "head-trail-beanie": ({ accent, dark }) => (
    <>
      <circle cx="60" cy="26" r="11" fill={accent} />
      <path d="M28 74 Q28 34 60 34 Q92 34 92 74 Z" />
      <rect x="24" y="70" width="72" height="20" rx="5" fill={dark} />
      <path d="M34 72 V88 M46 72 V88 M58 72 V88 M70 72 V88 M82 72 V88" stroke={accent} strokeWidth="2" strokeOpacity="0.7" fill="none" />
    </>
  ),
  "head-bucket-hat": ({ accent, shine }) => (
    <>
      <path d="M36 66 L40 36 Q60 28 80 36 L84 66 Z" />
      <path d="M36 62 Q60 68 84 62 L102 82 Q60 98 18 82 Z" />
      <path d="M40 36 Q60 28 80 36 L81 44 Q60 38 39 44 Z" fill={shine} stroke="none" />
      <path d="M37 60 Q60 66 83 60 M26 82 Q60 92 94 82" stroke={accent} strokeWidth="2" fill="none" />
    </>
  ),
  "head-neon-visor": ({ accent, dark }) => (
    <>
      <path d="M26 58 Q60 34 94 58 L94 70 Q60 52 26 70 Z" />
      <path d="M26 66 Q60 48 94 66 L106 82 Q60 74 14 82 Z" fill={dark} />
      <path d="M28 60 Q60 39 92 60" stroke={accent} strokeWidth="4" fill="none" />
      <path d="M18 80 Q60 72 102 80" stroke={accent} strokeWidth="2" fill="none" />
    </>
  ),
  "head-starweaver-hat": ({ accent, dark }) => (
    <>
      <path d="M36 82 Q52 52 62 16 Q70 30 88 30 Q74 38 84 82 Z" />
      <ellipse cx="60" cy="86" rx="46" ry="11" fill={dark} />
      <path d="M38 76 Q60 84 82 76" stroke={accent} strokeWidth="5" fill="none" />
      <g fill={accent} stroke="none"><path d="M58 46 l3 6 6 1 -5 4 2 6 -6 -3 -6 3 2 -6 -5 -4 6 -1 Z" /><circle cx="70" cy="66" r="2" /><circle cx="50" cy="66" r="1.5" /><circle cx="68" cy="34" r="1.5" /></g>
    </>
  ),
  "head-vanguard-helm": ({ accent, shine }) => (
    <>
      <path d="M52 26 Q60 2 92 12 Q74 16 70 30 Z" fill={accent} />
      <path d="M30 96 V58 Q30 24 60 24 Q90 24 90 58 V96 L74 90 L68 72 H52 L46 90 Z" />
      <path d="M34 54 H86 V64 H66 L60 82 L54 64 H34 Z" fill="#0b1220" />
      <path d="M30 58 Q30 24 60 24 Q90 24 90 58 L84 50 Q60 36 36 50 Z" fill={shine} stroke="none" />
      <path d="M60 26 V48" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "head-drake-horns": ({ accent }) => (
    <>
      <path d="M46 84 Q18 76 16 48 Q16 30 30 16 Q26 40 40 50 Q52 58 56 74 Z" />
      <path d="M74 84 Q102 76 104 48 Q104 30 90 16 Q94 40 80 50 Q68 58 64 74 Z" />
      <path d="M36 84 Q60 72 84 84 L80 94 Q60 84 40 94 Z" />
      <path d="M30 16 Q27 28 28 36 M90 16 Q93 28 92 36" stroke={accent} strokeWidth="4" fill="none" />
      <path d="M24 52 L36 50 M30 66 L44 60 M96 52 L84 50 M90 66 L76 60" stroke={accent} strokeWidth="1.5" fill="none" />
    </>
  ),
  "face-round-specs": ({ base, accent }) => (
    <>
      <g fill={accent} fillOpacity="0.3" stroke={base} strokeWidth="5"><circle cx="38" cy="62" r="17" /><circle cx="82" cy="62" r="17" /></g>
      <path d="M55 58 Q60 52 65 58 M21 58 L10 50 M99 58 L110 50" stroke={base} strokeWidth="4" fill="none" />
      <path d="M30 56 L38 50 M74 56 L82 50" stroke="#fff" strokeWidth="2" strokeOpacity="0.7" fill="none" />
    </>
  ),
  "face-filter-mask": ({ accent, dark, shine }) => (
    <>
      <path d="M30 46 L10 36 M90 46 L110 36" stroke={dark} strokeWidth="4" fill="none" />
      <path d="M28 44 Q60 32 92 44 L86 76 L60 94 L34 76 Z" />
      <path d="M28 44 Q60 32 92 44 L90 52 Q60 42 30 52 Z" fill={shine} stroke="none" />
      <g fill={dark}><circle cx="43" cy="68" r="11" /><circle cx="77" cy="68" r="11" /></g>
      <g stroke={accent} strokeWidth="2.5" fill="none"><circle cx="43" cy="68" r="6" /><circle cx="77" cy="68" r="6" /><path d="M52 52 H68 M54 58 H66" /></g>
    </>
  ),
  "face-scan-monocle": ({ accent, dark }) => (
    <>
      <path d="M12 46 Q30 38 52 48 L48 56 Q30 50 16 56 Z" />
      <circle cx="68" cy="60" r="28" fill={dark} />
      <circle cx="68" cy="60" r="21" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2" />
      <path d="M68 40 V50 M68 70 V80 M48 60 H58 M78 60 H88" stroke={accent} strokeWidth="2" fill="none" />
      <circle cx="68" cy="60" r="5" fill={accent} stroke="none" />
      <path d="M94 66 H110 M94 74 H104" stroke={accent} strokeWidth="2" fill="none" />
    </>
  ),
  "face-phantom-mask": ({ accent }) => (
    <>
      <path d="M20 34 Q40 24 60 36 Q80 24 100 34 Q98 70 76 76 L60 62 L44 76 Q22 70 20 34 Z" />
      <path d="M30 48 Q40 40 52 52 Q40 58 30 48 Z M90 48 Q80 40 68 52 Q80 58 90 48 Z" fill="#0b1220" />
      <path d="M34 60 L30 70 M86 60 L90 70 M60 38 V56 M26 36 Q40 30 52 40 M94 36 Q80 30 68 40" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "back-skate-deck": ({ accent, dark }) => (
    <g transform="rotate(38 60 60)">
      <rect x="46" y="8" width="28" height="104" rx="14" />
      <path d="M60 24 L68 44 H62 L66 66 L52 38 H59 Z" fill={accent} stroke="none" />
      <path d="M46 34 H38 M74 34 H82 M46 88 H38 M74 88 H82" stroke={dark} strokeWidth="4" fill="none" />
      <g fill={accent}><circle cx="37" cy="34" r="6" /><circle cx="83" cy="34" r="6" /><circle cx="37" cy="88" r="6" /><circle cx="83" cy="88" r="6" /></g>
    </g>
  ),
  "back-tide-cape": ({ accent, shine, dark }) => (
    <>
      <path d="M36 22 H84 L100 96 Q88 110 76 98 Q68 86 60 98 Q50 112 42 98 Q32 88 20 98 Z" />
      <path d="M50 28 Q46 60 34 92 M70 28 Q74 60 86 92" stroke={dark} strokeWidth="3" fill="none" />
      <path d="M36 22 H84 L86 34 H34 Z" fill={shine} stroke="none" />
      <path d="M24 88 Q34 80 44 90 Q52 102 60 90 Q68 78 76 90 Q86 100 96 88" stroke={accent} strokeWidth="3" fill="none" />
      <g fill={accent} stroke="none"><circle cx="38" cy="24" r="5" /><circle cx="82" cy="24" r="5" /></g>
    </>
  ),
  "back-prism-wings": ({ accent }) => (
    <>
      <path d="M56 62 L8 18 L30 50 Z M56 68 L6 56 L36 72 Z M56 76 L20 100 L46 86 Z" />
      <path d="M64 62 L112 18 L90 50 Z M64 68 L114 56 L84 72 Z M64 76 L100 100 L74 86 Z" />
      <path d="M56 62 L8 18 M56 68 L6 56 M64 62 L112 18 M64 68 L114 56" stroke={accent} strokeWidth="1.5" fill="none" />
      <path d="M60 46 L70 68 L60 94 L50 68 Z" fill={accent} />
    </>
  ),
  "back-thruster-pack": ({ accent, dark }) => (
    <>
      <path d="M32 82 Q40 116 48 82 Z M72 82 Q80 116 88 82 Z" fill={accent} stroke="none" />
      <path d="M36 82 Q40 100 44 82 Z M76 82 Q80 100 84 82 Z" fill="#fff" stroke="none" />
      <g><rect x="26" y="20" width="28" height="58" rx="14" /><rect x="66" y="20" width="28" height="58" rx="14" /></g>
      <rect x="50" y="36" width="20" height="30" rx="4" fill={dark} />
      <path d="M30 74 H50 V84 H30 Z M70 74 H90 V84 H70 Z" fill={dark} />
      <path d="M28 40 H52 M68 40 H92 M60 42 V60" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "acc-wristbands": ({ accent }) => (
    <>
      <rect x="16" y="38" width="40" height="34" rx="8" transform="rotate(-14 36 55)" />
      <rect x="64" y="56" width="40" height="34" rx="8" transform="rotate(12 84 73)" />
      <path d="M19 55 L54 46 M66 70 L101 77" stroke={accent} strokeWidth="6" fill="none" />
    </>
  ),
  "acc-signal-scarf": ({ accent, dark }) => (
    <>
      <path d="M28 34 Q60 18 92 34 Q94 56 60 60 Q26 56 28 34 Z" />
      <path d="M46 56 L66 58 L62 102 L40 100 Z" />
      <path d="M62 56 L80 52 L90 88 L72 94 Z" fill={dark} />
      <path d="M44 76 L64 78 M42 88 L63 90 M68 70 L84 66 M42 100 L41 110 M50 101 L49 111 M58 102 L57 112 M34 40 Q60 52 86 40" stroke={accent} strokeWidth="4" fill="none" />
    </>
  ),
  "acc-pulse-watch": ({ accent, dark }) => (
    <>
      <path d="M46 10 H74 L76 36 H44 Z M44 84 H76 L74 110 H46 Z" fill={dark} />
      <rect x="32" y="32" width="56" height="56" rx="14" />
      <rect x="39" y="39" width="42" height="42" rx="8" fill="#04070c" />
      <path d="M41 62 H50 L55 48 L63 74 L68 62 H79" stroke={accent} strokeWidth="3" fill="none" />
      <rect x="89" y="52" width="6" height="14" rx="2" />
    </>
  ),
  "acc-orbit-drone": ({ accent, dark }) => (
    <>
      <ellipse cx="60" cy="66" rx="52" ry="18" fill="none" stroke={accent} strokeWidth="1.5" strokeDasharray="5 5" />
      <path d="M38 48 L16 36 M82 48 L104 36" stroke={dark} strokeWidth="5" fill="none" />
      <g fill={accent} fillOpacity="0.6"><ellipse cx="16" cy="34" rx="15" ry="4" /><ellipse cx="104" cy="34" rx="15" ry="4" /></g>
      <ellipse cx="60" cy="58" rx="28" ry="24" />
      <circle cx="60" cy="58" r="12" fill="#04070c" />
      <circle cx="60" cy="58" r="6" fill={accent} stroke="none" />
      <path d="M50 90 L60 84 L70 90" stroke={accent} strokeWidth="3" fill="none" />
    </>
  ),
  "emote-friendly-wave": (paint) => figure(paint, "M60 48 L42 66 M60 48 L80 42 L86 20 M60 72 L48 102 M60 72 L72 102", <path d="M96 16 Q102 24 98 32 M104 10 Q114 24 106 38" />),
  "emote-shrug": (paint) => figure(paint, "M60 48 L40 62 L28 44 M60 48 L80 62 L92 44 M60 72 L48 102 M60 72 L72 102", <path d="M18 38 H34 M86 38 H102" />),
  "emote-double-cheer": (paint) => figure(paint, "M60 48 L40 34 L36 12 M60 48 L80 34 L84 12 M60 72 L46 100 M60 72 L74 100", <path d="M20 18 L28 24 M100 18 L92 24 M60 6 V14" />),
  "emote-slow-clap": (paint) => figure(paint, "M60 48 L38 64 L58 56 M60 48 L82 64 L62 56 M60 72 L50 102 M60 72 L70 102", <path d="M44 42 L36 34 M76 42 L84 34 M60 92 V92" />),
  "emote-power-flex": (paint) => figure(paint, "M60 48 L34 50 L32 26 M60 48 L86 50 L88 26 M60 72 L40 82 L40 104 M60 72 L80 82 L80 104", <path d="M16 36 L24 42 M104 36 L96 42 M16 60 H26 M104 60 H94" />),
  "emote-meteor-drop": (paint) => figure(paint, "M60 48 L36 60 L24 82 M60 48 L84 40 L96 20 M60 72 L38 84 L42 106 M60 72 L84 90 L98 106", <path d="M14 12 L34 30 M8 30 L22 42 M32 6 L44 20" />),
};
