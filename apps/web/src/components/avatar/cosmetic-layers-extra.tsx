import type { ReactNode } from "react";
import { darken, lighten, Pants, Shoes, SIDES, Soft, Solid, Top, type Rig } from "@/components/avatar/avatar-rig";

/**
 * Worn artwork for more catalog items, keyed by catalog key. Tops, bottoms, shoes and accessories are built on the
 * avatar's rig so they follow the body; heads, faces and backs draw in catalog space, like cosmetic-layers.tsx.
 */

export type WornPaint = { base: string; glow: string; skin: string; accent: string; dark: string; light: string; rig: Rig };
type Worn = Record<string, (paint: WornPaint) => ReactNode>;

/** The curve of a neckline, `drop` units below the shoulders. */
function neckline(rig: Rig, drop = 106) {
  return `M${100 - rig.neck - 1.5} 91 Q100 ${drop} ${100 + rig.neck + 1.5} 91`;
}

export const EXTRA_TOPS: Worn = {
  "top-circuit-hoodie": ({ base, glow, light, dark, skin, accent, rig }) => (
    <>
      <Top rig={rig} color={base} skin={skin} accent={accent} cuff={glow}>
        <path d={`M${100 - rig.waist + 5} 158 H${100 + rig.waist - 5} L${100 + rig.waist} 174 H${100 - rig.waist} Z`} fill={dark} />
        <path d="M80 190 V156 L90 147 V122 M120 190 V166 L111 158 V128" stroke={glow} strokeWidth="1.8" fill="none" />
        <g fill={glow}><circle cx="90" cy="122" r="3" /><circle cx="111" cy="128" r="3" /></g>
      </Top>
      <Solid rig={rig} d={`M${100 - rig.neck - 2} 89 C${100 - rig.neck - 9} 97 92 112 100 113 C108 112 ${100 + rig.neck + 9} 97 ${100 + rig.neck + 2} 89 C${100 + rig.neck} 101 ${100 - rig.neck} 101 ${100 - rig.neck - 2} 89 Z`} fill={light} />
    </>
  ),
  "top-basecamp-flannel": ({ base, glow, dark, skin, accent, rig }) => (
    <>
      <Top rig={rig} color={base} skin={skin} accent={accent} cuff={dark}>
        <path d="M40 126 H160 M40 156 H160 M82 80 V192 M118 80 V192" stroke={dark} strokeWidth="9" opacity="0.7" fill="none" />
        <path d="M40 140 H160 M40 171 H160 M70 80 V192 M130 80 V192" stroke={glow} strokeWidth="1.2" fill="none" />
        <path d="M100 108 V190" stroke={dark} strokeWidth="2.5" />
        <g fill={glow}><circle cx="100" cy="120" r="1.8" /><circle cx="100" cy="142" r="1.8" /><circle cx="100" cy="164" r="1.8" /></g>
      </Top>
      <Solid rig={rig} d={`M${100 - rig.neck - 2} 90 L100 104 L${100 + rig.neck + 2} 90 L${100 + rig.neck + 6} 102 L106 112 L100 104 L94 112 L${100 - rig.neck - 6} 102 Z`} fill={dark} />
    </>
  ),
  "top-stripe-polo": ({ base, glow, skin, accent, rig }) => (
    <>
      <Top rig={rig} color={base} skin={skin} accent={accent} sleeve={0.42} cuff={glow}>
        <path d="M40 132 Q100 138 160 132 V148 Q100 154 40 148 Z" fill={glow} />
        <path d="M100 100 V126" stroke={darken(base, 0.45)} strokeWidth="3" />
        <g fill={glow}><circle cx="100" cy="112" r="1.3" /><circle cx="100" cy="120" r="1.3" /></g>
      </Top>
      <Solid rig={rig} d={`M${100 - rig.neck - 2} 89 L100 103 L${100 + rig.neck + 2} 89 L${100 + rig.neck + 7} 99 L105 110 L100 103 L95 110 L${100 - rig.neck - 7} 99 Z`} fill={glow} />
    </>
  ),
  "top-arena-tank": ({ base, glow, skin, accent, rig }) => {
    const w = rig.waist;
    const tank = `M${100 - rig.neck - 9} 96 L${100 - rig.neck - 2} 93 Q100 126 ${100 + rig.neck + 2} 93 L${100 + rig.neck + 9} 96 C${100 + rig.neck + 7} 118 ${100 + rig.shoulder - 8} 128 ${100 + w + 1} 134 L${100 + w + 1} 155 C${100 + w + 1} 166 ${100 + rig.hip + 1} 170 ${100 + rig.hip + 1} 183 Q100 188 ${100 - rig.hip - 1} 183 C${100 - rig.hip - 1} 170 ${100 - w - 1} 166 ${100 - w - 1} 155 L${100 - w - 1} 134 C${100 - rig.shoulder + 8} 128 ${100 - rig.neck - 7} 118 ${100 - rig.neck - 9} 96 Z`;
    return (
      <>
        <Top rig={rig} color={skin} skin={skin} accent={accent} sleeve={0} />
        <Solid rig={rig} d={tank} fill={base} />
        <path d={neckline(rig, 126)} stroke={glow} strokeWidth="2.6" fill="none" />
        <path d={`M${100 - rig.hip} 178 Q100 183 ${100 + rig.hip} 178`} stroke={glow} strokeWidth="2.6" fill="none" />
        <path d="M91 142 l9 -5 l9 5 M91 150 l9 -5 l9 5" stroke={glow} strokeWidth="2.2" fill="none" />
      </>
    );
  },
  "top-varsity-bomber": ({ base, glow, dark, skin, accent, rig }) => (
    <>
      <Top rig={rig} color={base} skin={skin} accent={accent} sleeveColor={glow} cuff={dark} pad={1}>
        <path d={`M${100 - rig.hip - 6} 172 Q100 178 ${100 + rig.hip + 6} 172 V190 H${100 - rig.hip - 6} Z`} fill={dark} />
        <path d={`M${100 - rig.hip - 6} 177 Q100 183 ${100 + rig.hip + 6} 177`} stroke={glow} strokeWidth="1.8" fill="none" />
        <path d="M100 100 V172" stroke={glow} strokeWidth="1.8" />
        <path d="M82 121 h13 v5 h-8 v3 h6 v4 h-6 v7 h-5 z" fill={glow} />
      </Top>
      <path d={neckline(rig, 108)} stroke={dark} strokeWidth="5" fill="none" />
      <path d={neckline(rig, 108)} stroke={glow} strokeWidth="1.4" fill="none" />
    </>
  ),
  "top-frostline-puffer": ({ base, glow, dark, skin, accent, rig }) => (
    <>
      <Top rig={rig} color={base} skin={skin} accent={accent} cuff={dark} pad={3}>
        {[120, 138, 156, 172].map((y) => (
          <g key={y}>
            <Soft rig={rig} cx={100} cy={y - 8} rx={rig.shoulder} ry={6} kind="lit" />
            <path d={`M40 ${y} Q100 ${y + 7} 160 ${y}`} stroke={dark} strokeWidth="2" fill="none" />
          </g>
        ))}
        <path d="M100 98 V190" stroke={glow} strokeWidth="2.6" />
      </Top>
      {SIDES.map((s) =>
        [0.3, 0.55, 0.78].map((t) => {
          const { p, w } = rig.armPoint(s, t);
          return <path key={`${s}${t}`} d={`M${p[0] - w - 3} ${p[1] - 1} Q${p[0]} ${p[1] + 4} ${p[0] + w + 3} ${p[1] - 1}`} stroke={dark} strokeWidth="1.6" fill="none" />;
        }),
      )}
      <Solid rig={rig} d={`M${100 - rig.neck - 5} 88 Q100 98 ${100 + rig.neck + 5} 88 L${100 + rig.neck + 8} 103 Q100 114 ${100 - rig.neck - 8} 103 Z`} fill={base} />
      <path d="M100 95 v14" stroke={glow} strokeWidth="2.6" />
    </>
  ),
  "top-ember-vest": ({ base, glow, dark, light, skin, accent, rig }) => (
    <>
      <Top rig={rig} color={dark} skin={skin} accent={accent} cuff={base} />
      <Solid rig={rig} d={`M${100 - rig.neck - 6} 97 L92 96 L100 110 L108 96 L${100 + rig.neck + 6} 97 L${100 + rig.shoulder - 9} 128 L${100 + rig.waist} 170 L100 180 L${100 - rig.waist} 170 L${100 - rig.shoulder + 9} 128 Z`} fill={base} />
      <path d={`M${100 - rig.waist - 2} 150 L100 162 L${100 + rig.waist + 2} 150 M${100 - rig.waist} 163 L100 173 L${100 + rig.waist} 163`} stroke={dark} strokeWidth="2.6" fill="none" />
      <path d="M100 120 l13 14 l-13 19 l-13 -19 z" fill={glow} />
      <Soft rig={rig} cx={97} cy={129} rx={6} ry={8} kind="lit" />
      {SIDES.map((s) => (
        <g key={s}>
          <Solid rig={rig} d={`M${100 + s * (rig.shoulder - 14)} 101 Q${100 + s * (rig.shoulder + 6)} 90 ${100 + s * (rig.shoulder + 10)} 116 L${100 + s * (rig.shoulder - 4)} 121 Z`} fill={light} shade="ball" />
          <path d={`M${100 + s * (rig.shoulder - 9)} 105 Q${100 + s * (rig.shoulder + 3)} 100 ${100 + s * (rig.shoulder + 6)} 112`} stroke={glow} strokeWidth="2.2" fill="none" />
          <Solid rig={rig} d={rig.arm(s, 0.92, 2, 0.62).d} fill={base} />
        </g>
      ))}
    </>
  ),
  "top-aurora-robe": ({ base, glow, light, skin, accent, rig }) => {
    const h = rig.hip;
    const skirt = `M${100 - rig.waist - 1} 156 C${100 - h - 4} 180 ${100 - h - 14} 230 ${100 - h - 18} 256 Q100 268 ${100 + h + 18} 256 C${100 + h + 14} 230 ${100 + h + 4} 180 ${100 + rig.waist + 1} 156 Z`;
    return (
      <>
        <Solid rig={rig} d={skirt} fill={base} />
        <path d={`M${100 - h - 14} 242 Q${100 - 8} 204 100 226 T${100 + h + 12} 196`} stroke={glow} strokeWidth="4" fill="none" opacity="0.9" />
        <path d={`M${100 - h - 16} 253 Q${100 - 4} 224 102 242 T${100 + h + 16} 226`} stroke="#c084fc" strokeWidth="3" fill="none" opacity="0.85" />
        <path d={`M100 176 V262 M${100 - 12} 182 Q${100 - 16} 220 ${100 - h - 4} 259 M112 182 Q116 220 ${100 + h + 4} 259`} stroke={darken(base, 0.45)} strokeWidth="1.2" fill="none" />
        <Top rig={rig} color={base} skin={skin} accent={accent} hem={172} />
        {SIDES.map((s) => {
          const { p } = rig.armPoint(s, 0.95);
          const e = rig.armPoint(s, 0.45);
          return <Solid key={s} rig={rig} d={`M${e.p[0] - e.w - 1} ${e.p[1]} L${p[0] - 13 + s * 3} ${p[1] + 4} Q${p[0] + s * 3} ${p[1] + 10} ${p[0] + 13 + s * 3} ${p[1] + 2} L${e.p[0] + e.w + 1} ${e.p[1]} Z`} fill={light} />;
        })}
        <path d={`M${100 - rig.neck - 2} 91 L100 140 L${100 + rig.neck + 2} 91`} stroke={glow} strokeWidth="3" fill="none" />
        <Solid rig={rig} d={`M${100 - rig.waist - 2} 160 Q100 166 ${100 + rig.waist + 2} 160 v9 Q100 175 ${100 - rig.waist - 2} 169 Z`} fill={glow} />
      </>
    );
  },
};

export const EXTRA_BOTTOMS: Worn = {
  "bottom-street-denim": ({ base, glow, skin, accent, rig }) => (
    <>
      <Pants rig={rig} color={base} skin={skin} accent={accent}>
        {SIDES.map((s) => {
          const thigh = rig.legPoint(s, 0.3);
          return <Soft key={s} rig={rig} cx={thigh.p[0] - 2} cy={thigh.p[1]} rx={thigh.w * 0.7} ry={18} kind="lit" opacity={0.8} />;
        })}
        <path d={`M${100 - rig.hip} 176 Q100 181 ${100 + rig.hip} 176 M${100 - rig.hip + 3} 177 q1 11 14 8 M${100 + rig.hip - 3} 177 q-1 11 -14 8 M100 178 v14`} stroke={glow} strokeWidth="1.2" strokeDasharray="2.4 1.4" fill="none" />
        {SIDES.map((s) => <path key={s} d={`M${rig.legPoint(s, 0.12).p[0] + s * 4} 190 L${rig.legPoint(s, 0.5).p[0] + s * 3} 222 L${rig.legPoint(s, 0.95).p[0] + s * 2} 262`} stroke={glow} strokeWidth="1" strokeDasharray="2.4 1.4" fill="none" />)}
      </Pants>
      {SIDES.map((s) => <Solid key={s} rig={rig} d={rig.leg(s, 1, 0.8, 0.92).d} fill={lighten(base, 0.25)} />)}
    </>
  ),
  "bottom-court-shorts": ({ base, glow, skin, accent, rig }) => (
    <Pants rig={rig} color={base} skin={skin} accent={accent} length={0.42} pad={1.6}>
      {SIDES.map((s) => <path key={s} d={`M${100 + s * (rig.hip - 2)} 174 L${rig.legPoint(s, 0.42).p[0] + s * rig.legPoint(s, 0.42).w * 0.7} 216`} stroke={glow} strokeWidth="4.5" />)}
      <path d={`M${100 - rig.hip} 174 Q100 179 ${100 + rig.hip} 174`} stroke={glow} strokeWidth="2" fill="none" />
    </Pants>
  ),
  "bottom-trail-cargo": ({ base, glow, skin, accent, rig }) => (
    <>
      <Pants rig={rig} color={base} skin={skin} accent={accent} pad={1.2} />
      {SIDES.map((s) => {
        const { p, w } = rig.legPoint(s, 0.38);
        const x = p[0] + s * w * 0.5;
        return (
          <g key={s}>
            <Solid rig={rig} d={`M${x - 7} ${p[1] - 8} h14 v17 q-7 4 -14 0 z`} fill={glow} />
            <path d={`M${x - 7} ${p[1] - 2} h14`} stroke={lighten(base, 0.3)} strokeWidth="1.2" />
            <Solid rig={rig} d={rig.leg(s, 1, 1.6, 0.9).d} fill={glow} />
          </g>
        );
      })}
    </>
  ),
  "bottom-camo-fatigues": ({ base, glow, skin, accent, rig }) => (
    <>
      <Pants rig={rig} color={base} skin={skin} accent={accent} pad={0.6}>
        {SIDES.map((s) =>
          [0.08, 0.3, 0.52, 0.72, 0.92].map((t, i) => {
            const { p, w } = rig.legPoint(s, t);
            const x = p[0] + (i % 2 ? s : -s) * w * 0.5;
            return <path key={`${s}${t}`} d={`M${x - 7} ${p[1]} q3 -8 10 -4 q7 1 3 7 q-2 7 -8 3 q-6 0 -5 -6 z`} fill={i % 3 === 1 ? "#a16207" : glow} />;
          }),
        )}
      </Pants>
      <path d={`M${100 - rig.hip + 1} 178 Q100 183 ${100 + rig.hip - 1} 178`} stroke={darken(glow, 0.2)} strokeWidth="4" fill="none" />
    </>
  ),
  "bottom-circuit-tights": ({ base, glow, skin, accent, rig }) => (
    <Pants rig={rig} color={base} skin={skin} accent={accent} pad={-1}>
      {SIDES.map((s) => {
        const [a, k, c] = [0.1, 0.5, 0.9].map((t) => rig.legPoint(s, t).p);
        return (
          <g key={s}>
            <path d={`M${a[0] + s * 4} ${a[1]} V${a[1] + 20} L${k[0]} ${k[1]} V${k[1] + 14} L${c[0] - s * 3} ${c[1]} M${k[0]} ${k[1]} h${s * 8}`} stroke={glow} strokeWidth="1.8" fill="none" />
            <g fill={glow}><circle cx={k[0] + s * 8} cy={k[1]} r="2.5" /><circle cx={c[0] - s * 3} cy={c[1]} r="2.5" /></g>
          </g>
        );
      })}
    </Pants>
  ),
  "bottom-ember-greaves": ({ base, glow, light, skin, accent, rig }) => (
    <>
      <Pants rig={rig} color={base} skin={skin} accent={accent}>
        <path d={`M${100 - rig.hip} 177 Q100 182 ${100 + rig.hip} 177`} stroke={glow} strokeWidth="3" fill="none" />
      </Pants>
      {SIDES.map((s) => {
        const { p, w } = rig.legPoint(s, 0.5);
        return (
          <g key={s}>
            <Solid rig={rig} d={rig.leg(s, 0.95, 2, 0.55).d} fill={light} />
            <Solid rig={rig} d={`M${p[0]} ${p[1] - 13} l${w + 3} 8 l-2 11 l${-w - 1} 7 l${-w - 1} -7 l-2 -11 z`} fill={light} shade="ball" />
            <path d={`M${p[0] - w} ${p[1] - 3} L${p[0]} ${p[1] + 4} L${p[0] + w} ${p[1] - 3} M${p[0]} ${p[1] + 14} V254`} stroke={glow} strokeWidth="2.4" fill="none" />
          </g>
        );
      })}
    </>
  ),
};

export const EXTRA_SHOES: Worn = {
  "shoes-canvas-lows": ({ base, glow, accent, rig }) => (
    <Shoes rig={rig} color={base} accent={accent} sole={glow}>
      {(s, x) => <path d={`M${x - 4} 259 l8 4 m0 -4 l-8 4 M${x - 3 + s} 264 l8 4 m0 -4 l-8 4`} stroke={glow} strokeWidth="1.3" />}
    </Shoes>
  ),
  "shoes-pool-slides": ({ base, glow, skin, rig }) => (
    <>
      {SIDES.map((s) => {
        const { x, w } = rig.ankle(s);
        return (
          <g key={s}>
            <Solid rig={rig} d={rig.shoe(s, 257, -1)} fill={skin} />
            <path d={`M${x + s * (w + 1)} 269 v4 M${x + s * (w + 4)} 269 v4`} stroke={darken(skin, 0.3)} strokeWidth="0.7" />
            <Solid rig={rig} d={rig.sole(s, 272, 278, 1)} fill={base} />
            <Solid rig={rig} d={`M${x - w - 1} 264 Q${x} 260 ${x + w + 1} 264 L${x + w + 2} 271 Q${x} 268 ${x - w - 2} 271 Z`} fill={base} />
            <path d={`M${x - w - 1} 267.5 Q${x} 264 ${x + w + 1} 267.5`} stroke={glow} strokeWidth="1.8" fill="none" />
          </g>
        );
      })}
    </>
  ),
  "shoes-trail-boots": ({ base, glow, accent, rig }) => (
    <Shoes rig={rig} color={base} accent={accent} sole="#1c1917" top={247} chunk={1}>
      {(s, x, w) => (
        <>
          <path d={`M${x - w} 250 Q${x} 253 ${x + w} 250`} stroke={darken(base, 0.45)} strokeWidth="3.5" fill="none" />
          <path d={`M${x - 4} 256 h8 M${x - 3.5 + s} 260 h8 M${x - 3 + s * 2} 264 h8`} stroke={glow} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </Shoes>
  ),
  "shoes-neon-hightops": ({ base, glow, accent, rig }) => (
    <Shoes rig={rig} color={base} accent={accent} sole="#f8fafc" top={248}>
      {(s, x, w) => <path d={`M${x - w} 251 Q${x} 254 ${x + w} 251 M${x - s * w} 268 q${s * w} -12 ${s * (w * 2 + 4)} -1 M${x} 256 v6`} stroke={glow} strokeWidth="2.2" fill="none" />}
    </Shoes>
  ),
  "shoes-hover-soles": ({ base, glow, accent, rig }) => (
    <>
      <Shoes rig={rig} color={base} accent={accent} sole={darken(base, 0.45)} top={253} chunk={1.5} />
      {SIDES.map((s) => {
        const { x, w } = rig.ankle(s);
        return (
          <g key={s} fill="none">
            <ellipse cx={x + s * 3} cy="281" rx={w + 9} ry="3" stroke={glow} strokeWidth="2.4" />
            <ellipse cx={x + s * 3} cy="285" rx={w + 5} ry="2" stroke={glow} strokeWidth="1.2" opacity="0.55" />
          </g>
        );
      })}
    </>
  ),
  "shoes-inferno-stompers": ({ base, glow, accent, rig }) => (
    <Shoes rig={rig} color={base} accent={accent} sole="#1c1917" top={245} chunk={2}>
      {(s, x, w) => (
        <>
          <path d={`M${x - s * (w + 2)} 273 q${s * 1} -18 ${s * 6} -8 q${s * 2} -16 ${s * 7} -2 q${s * 5} -10 ${s * 5} 1 q${s * 5} -2 ${s * 5} 9 z`} fill={glow} />
          <path d={`M${x - w} 249 Q${x} 252 ${x + w} 249 M${x - w} 254 Q${x} 257 ${x + w} 254`} stroke={glow} strokeWidth="2" fill="none" />
        </>
      )}
    </Shoes>
  ),
};

export const EXTRA_HEADS: Worn = {
  "head-trail-beanie": ({ base, glow, dark, rig }) => (
    <>
      <Solid rig={rig} d="M91 14 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 z" fill={glow} shade="ball" />
      <Solid rig={rig} d="M69 52 q-1 -36 31 -36 q32 0 31 36 z" fill={base} shade="ball" />
      <path d="M84 24 q-6 8 -6 20 M100 17 v26 M116 24 q6 8 6 20" stroke={darken(base, 0.25)} strokeWidth="1.4" fill="none" />
      <Solid rig={rig} d="M67 43 q33 -8 66 0 v13 q-33 -8 -66 0 z" fill={dark} />
      <path d="M78 43 v10 M90 40 v10 M102 40 v10 M114 41 v10 M124 43 v10" stroke={glow} strokeWidth="1.5" />
    </>
  ),
  "head-bucket-hat": ({ base, glow, dark, rig }) => (
    <>
      <Solid rig={rig} d="M74 46 l5 -28 q21 -9 42 0 l5 28 z" fill={base} />
      <Solid rig={rig} d="M74 43 q26 8 52 0 l20 17 q-46 -14 -92 0 z" fill={dark} />
      <path d="M75 40 q25 7 50 0" stroke={glow} strokeWidth="3.5" fill="none" />
      <path d="M64 56 q36 -11 72 0" stroke={lighten(base, 0.2)} strokeWidth="0.8" fill="none" strokeDasharray="3 2" />
    </>
  ),
  "head-neon-visor": ({ base, glow, dark, rig }) => (
    <>
      <Solid rig={rig} d="M69 46 q31 -16 62 0 v11 q-31 -12 -62 0 z" fill={base} />
      <Solid rig={rig} d="M70 53 q30 -13 60 0 l15 11 q-45 -12 -90 0 z" fill={dark} />
      <path d="M71 47 q29 -14 58 0" stroke={glow} strokeWidth="3.5" fill="none" />
      <path d="M57 63 q43 -11 86 0" stroke={glow} strokeWidth="1.2" fill="none" opacity="0.7" />
    </>
  ),
  "head-starweaver-hat": ({ base, glow, dark, rig }) => (
    <>
      <Solid rig={rig} d="M71 48 q0 -30 29 -30 q29 0 29 30 z" fill={dark} shade="ball" />
      <Solid rig={rig} d="M75 47 q17 -24 27 -68 q8 16 30 14 q-16 10 -7 54 z" fill={base} />
      <Solid rig={rig} d="M54 49 q46 -20 92 0 q-46 18 -92 0 z" fill={dark} />
      <path d="M77 41 q23 8 47 0" stroke={glow} strokeWidth="5" fill="none" />
      <path d="M100 10 l3 7 7 1 -5 5 2 7 -7 -4 -7 4 2 -7 -5 -5 7 -1 z" fill={glow} />
      <g fill={glow}><circle cx="112" cy="0" r="1.5" /><circle cx="92" cy="32" r="1.2" /></g>
    </>
  ),
  "head-vanguard-helm": ({ base, glow, dark, rig }) => (
    <>
      <Solid rig={rig} d="M94 22 q8 -30 46 -18 q-22 4 -28 22 z" fill={glow} />
      <Solid rig={rig} d="M66 96 v-46 q0 -32 34 -32 q34 0 34 32 v46 l-18 -7 l-4 -20 h-24 l-4 20 z" fill={base} shade="ball" />
      <path d="M71 62 h58 l-2 12 h-19 l-8 17 l-8 -17 h-19 z" fill="#0b1220" />
      <path d="M76 68 h14 M110 68 h14" stroke={glow} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M100 20 v38 M69 56 q31 -12 62 0" stroke={dark} strokeWidth="3" fill="none" />
      <path d="M76 36 q8 -12 20 -14" stroke="#ffffff" strokeWidth="2.5" fill="none" opacity="0.5" strokeLinecap="round" />
    </>
  ),
  "head-drake-horns": ({ base, glow, rig }) => (
    <>
      <Solid rig={rig} d="M82 46 q-30 -2 -32 -28 q0 -14 12 -24 q-4 22 10 28 q12 6 18 16 z" fill={base} />
      <Solid rig={rig} d="M118 46 q30 -2 32 -28 q0 -14 -12 -24 q4 22 -10 28 q-12 6 -18 16 z" fill={base} />
      <path d="M62 -6 q-4 10 -3 18 M138 -6 q4 10 3 18" stroke={glow} strokeWidth="4" fill="none" />
      <path d="M58 24 l12 -3 M66 36 l12 -7 M142 24 l-12 -3 M134 36 l-12 -7" stroke={glow} strokeWidth="1.5" />
    </>
  ),
};

export const EXTRA_FACES: Worn = {
  "face-round-specs": ({ base, glow }) => (
    <>
      <g fill={glow} fillOpacity="0.22" stroke={base} strokeWidth="2.2"><circle cx="86" cy="71" r="10.5" /><circle cx="114" cy="71" r="10.5" /></g>
      <path d="M96 69 q4 -4 8 0 M75.5 69 l-8 -2 M124.5 69 l8 -2" stroke={base} strokeWidth="2.2" fill="none" />
      <path d="M80 68 q3 -4 8 -4 M108 68 q3 -4 8 -4" stroke="#ffffff" strokeWidth="1.6" fill="none" opacity="0.7" strokeLinecap="round" />
    </>
  ),
  "face-filter-mask": ({ base, glow, dark, rig }) => (
    <>
      <path d="M73 80 l-8 -10 M127 80 l8 -10" stroke={dark} strokeWidth="3" />
      <Solid rig={rig} d="M72 79 q28 -11 56 0 l-6 17 q-22 18 -44 0 z" fill={base} />
      <g fill={dark} stroke={glow} strokeWidth="2"><circle cx="86" cy="91" r="7" /><circle cx="114" cy="91" r="7" /></g>
      <path d="M94 82 h12 M96 96 h8" stroke={glow} strokeWidth="2" />
    </>
  ),
  "face-scan-monocle": ({ base, glow }) => (
    <>
      <path d="M126 68 l10 -4" stroke={base} strokeWidth="5" />
      <circle cx="114" cy="70" r="13" fill={glow} fillOpacity="0.28" stroke={base} strokeWidth="4" />
      <circle cx="114" cy="70" r="7" fill="none" stroke={glow} strokeWidth="1.5" />
      <path d="M114 59 v6 M114 75 v6 M103 70 h6 M119 70 h6" stroke={glow} strokeWidth="1.5" />
      <path d="M106 66 q2 -5 7 -6" stroke="#ffffff" strokeWidth="1.6" fill="none" opacity="0.8" />
    </>
  ),
  "face-phantom-mask": ({ base, glow, rig }) => (
    <>
      <Solid rig={rig} d="M69 58 q17 -7 31 4 q14 -11 31 -4 q0 27 -21 29 l-10 -10 l-10 10 q-21 -2 -21 -29 z" fill={base} />
      <path d="M77 70 q9 -8 18 1 q-10 6 -18 -1 z M123 70 q-9 -8 -18 1 q10 6 18 -1 z" fill="#0b1220" />
      <path d="M80 79 l-4 6 M120 79 l4 6 M100 63 v10 M73 60 q10 -4 18 2 M127 60 q-10 -4 -18 2" stroke={glow} strokeWidth="2" fill="none" />
    </>
  ),
};

export const EXTRA_BACKS: Worn = {
  "back-skate-deck": ({ base, glow, rig }) => (
    <g transform="rotate(45 100 148)">
      <Solid rig={rig} d="M83 75 a17 17 0 0 1 34 0 v146 a17 17 0 0 1 -34 0 z" fill={base} />
      <path d="M100 66 l8 18 h-6 l4 16 l-12 -22 h7 z" fill={glow} />
      <g fill={glow}><circle cx="80" cy="82" r="7" /><circle cx="120" cy="82" r="7" /><circle cx="80" cy="214" r="7" /><circle cx="120" cy="214" r="7" /></g>
    </g>
  ),
  "back-tide-cape": ({ base, glow, dark, rig }) => (
    <>
      <Solid rig={rig} d="M68 116 h64 l32 126 q-17 16 -32 2 q-16 -14 -32 2 q-17 16 -32 -2 q-15 -14 -32 0 z" fill={base} />
      <path d="M72 132 q-6 58 -24 104 M128 132 q6 58 24 104 M86 190 q-2 30 -8 50 M114 190 q2 30 8 50" stroke={dark} strokeWidth="4" fill="none" />
      <path d="M40 232 q15 -12 30 2 q15 16 30 0 q15 -14 30 0 q15 14 30 -2" stroke={glow} strokeWidth="3" fill="none" />
    </>
  ),
  "back-prism-wings": ({ base, glow, rig }) => (
    <>
      <Solid rig={rig} d="M74 140 l-70 -58 l36 50 z M72 150 l-70 -8 l50 24 z M72 166 l-52 34 l46 -18 z" fill={base} />
      <Solid rig={rig} d="M126 140 l70 -58 l-36 50 z M128 150 l70 -8 l-50 24 z M128 166 l52 34 l-46 -18 z" fill={base} />
      <path d="M74 140 l-70 -58 M72 150 l-70 -8 M72 166 l-52 34 M126 140 l70 -58 M128 150 l70 -8 M128 166 l52 34" stroke={glow} strokeWidth="2" />
    </>
  ),
  "back-thruster-pack": ({ base, glow, dark, rig }) => (
    <>
      <path d="M30 186 q10 52 20 0 z M150 186 q10 52 20 0 z" fill={glow} />
      <path d="M35 186 q5 26 10 0 z M155 186 q5 26 10 0 z" fill="#ffffff" />
      <rect x="56" y="138" width="88" height="24" fill={dark} />
      <Solid rig={rig} d="M26 126 a14 14 0 0 1 28 0 v40 a14 14 0 0 1 -28 0 z" fill={base} />
      <Solid rig={rig} d="M146 126 a14 14 0 0 1 28 0 v40 a14 14 0 0 1 -28 0 z" fill={base} />
      <Solid rig={rig} d="M28 176 h24 v11 h-24 z M148 176 h24 v11 h-24 z" fill={dark} />
      <path d="M28 134 h24 M148 134 h24" stroke={glow} strokeWidth="3" />
    </>
  ),
};

export const EXTRA_ACCESSORIES: Worn = {
  "acc-wristbands": ({ base, glow, rig }) => (
    <>
      {SIDES.map((s) => (
        <g key={s}>
          <Solid rig={rig} d={rig.arm(s, 0.99, 2.2, 0.84).d} fill={base} />
          <path d={`M${rig.armPoint(s, 0.915).p[0] - rig.armPoint(s, 0.915).w - 2} ${rig.armPoint(s, 0.915).p[1]} l${rig.armPoint(s, 0.915).w * 2 + 4} -0.5`} stroke={glow} strokeWidth="2" />
        </g>
      ))}
    </>
  ),
  "acc-signal-scarf": ({ base, glow, dark, rig }) => (
    <>
      <Solid rig={rig} d="M97 104 l14 1 l1 46 l-14 2 z" fill={base} />
      <Solid rig={rig} d="M105 103 l11 -2 l9 33 l-12 4 z" fill={dark} />
      <Solid rig={rig} d={`M${100 - rig.neck - 5} 87 Q100 98 ${100 + rig.neck + 5} 87 Q${100 + rig.neck + 10} 100 ${100 + rig.neck + 4} 105 Q100 115 ${100 - rig.neck - 4} 105 Q${100 - rig.neck - 10} 100 ${100 - rig.neck - 5} 87 Z`} fill={base} />
      <path d={`M${100 - rig.neck - 4} 97 Q100 108 ${100 + rig.neck + 4} 97 M98 132 l14 -1 M98 142 l14 -1 M111 122 l12 -4`} stroke={glow} strokeWidth="3" fill="none" />
    </>
  ),
  "acc-pulse-watch": ({ base, glow, rig }) => {
    const { p, w } = rig.armPoint(-1, 0.9);
    return (
      <>
        <Solid rig={rig} d={rig.arm(-1, 0.95, 1.6, 0.85).d} fill={base} />
        <rect x={p[0] - w - 2} y={p[1] - 7} width={w * 2 + 4} height="13" rx="4" fill={base} stroke={glow} strokeWidth="1.5" />
        <path d={`M${p[0] - w} ${p[1]} h${w * 0.6} l2 -4 l3 7 l2 -3 h${w * 0.6}`} stroke={glow} strokeWidth="1.3" fill="none" />
      </>
    );
  },
  "acc-orbit-drone": ({ base, glow, dark, rig }) => (
    <g transform="translate(166 82)">
      <path d="M-8 -4 l-10 -7 M8 -4 l10 -7" stroke={dark} strokeWidth="3" />
      <g fill={glow} fillOpacity="0.7"><ellipse cx="-19" cy="-12" rx="9" ry="2.5" /><ellipse cx="19" cy="-12" rx="9" ry="2.5" /></g>
      <Solid rig={rig} d="M-13 0 a13 11 0 1 0 26 0 a13 11 0 1 0 -26 0 z" fill={base} shade="ball" />
      <circle r="5.5" fill="#04070c" />
      <circle r="2.8" fill={glow} />
      <circle cx="-1" cy="-1" r="0.9" fill="#ffffff" />
      <path d="M-6 18 l6 -4 l6 4" stroke={glow} strokeWidth="2" fill="none" />
    </g>
  ),
};
