import type { ReactNode } from "react";
import type { AvatarConfig } from "@/lib/api";

/**
 * The body every layer is drawn on (200 x 320 canvas, figure centred on x = 100). The renderer and the worn items
 * both build their shapes from this, so clothing follows the silhouette and pose of every body type exactly.
 *
 * Shading is done with colour-neutral gradients (see RigDefs) laid over flat fills: a key light from the upper left
 * and a core shadow on the right. No SVG filters, because the store draws dozens of avatars on one screen.
 */

// ---------------------------------------------------------------------------
// Colour helpers
// ---------------------------------------------------------------------------

function rgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  if (value.length !== 6) return [128, 128, 128];
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16)) as [number, number, number];
}

function hex(channels: number[]) {
  return `#${channels.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("")}`;
}

export function darken(color: string, amount = 0.25) {
  return hex(rgb(color).map((c) => c * (1 - amount)));
}

export function lighten(color: string, amount = 0.25) {
  return hex(rgb(color).map((c) => c + (255 - c) * amount));
}

export function mix(a: string, b: string, t: number) {
  const [x, y] = [rgb(a), rgb(b)];
  return hex(x.map((c, i) => c + (y[i] - c) * t));
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

const BODY = {
  slim: { shoulder: 29, waist: 17.5, hip: 21.5, arm: 6.4, leg: 10, neck: 7.5 },
  athletic: { shoulder: 35, waist: 21.5, hip: 23.5, arm: 7.8, leg: 11.5, neck: 9 },
  broad: { shoulder: 42, waist: 29, hip: 28, arm: 9.8, leg: 13.5, neck: 11.5 },
} as const;

export type Side = -1 | 1;
export const SIDES: Side[] = [-1, 1];

type Point = [number, number];

/** A limb outline: the closed shape, plus its right-hand edge for the rim light. */
export type Limb = { d: string; edge: string };

const n = (value: number) => Math.round(value * 10) / 10;
const at = (p: Point) => `${n(p[0])} ${n(p[1])}`;

/** Smooth curve through the points (Catmull-Rom), without the leading move. */
function curve(points: Point[]) {
  let d = "";
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b, c, e] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    d += ` C${at([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${at([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${at(c)}`;
  }
  return d;
}

/** Point and half-width at `t` (0 to 1) along a two-segment limb. */
function along(joints: Point[], widths: number[], t: number): { p: Point; w: number } {
  const seg = t < 0.5 ? 0 : 1;
  const u = (t - seg * 0.5) * 2;
  const [a, b] = [joints[seg], joints[seg + 1]];
  // Muscle belly just below each joint.
  const belly = 1 + 0.07 * Math.sin(Math.PI * u) * (seg ? 1.4 : 1);
  return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], w: (widths[seg] + (widths[seg + 1] - widths[seg]) * u) * belly };
}

function limb(joints: Point[], widths: number[], from: number, to: number, pad: number): Limb {
  const steps = [0, 0.14, 0.3, 0.5, 0.64, 0.8, 1];
  const ts = [from, ...steps.filter((t) => t > from + 0.05 && t < to - 0.05), to];
  const samples = ts.map((t) => along(joints, widths, t));
  const sides = [1, -1].map((dir) =>
    samples.map(({ p, w }, i): Point => {
      const a = samples[Math.max(0, i - 1)].p;
      const b = samples[Math.min(samples.length - 1, i + 1)].p;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const half = w + pad;
      return [p[0] + (dir * (b[1] - a[1]) * half) / length, p[1] - (dir * (b[0] - a[0]) * half) / length];
    }),
  );
  const [right, left] = sides;
  const back = [...left].reverse();
  const end = samples[samples.length - 1];
  const start = samples[0];
  const d = `M${at(right[0])}${curve(right)} Q${at([end.p[0], end.p[1] + (to < 1 ? end.w * 0.3 : end.w * 0.8)])} ${at(back[0])}${curve(back)} Q${at([start.p[0], start.p[1] - (start.w + pad) * 1.3])} ${at(right[0])} Z`;
  return { d, edge: `M${at(right[0])}${curve(right)}` };
}

export function makeRig(body: AvatarConfig["body"], uid: string, size: number) {
  const b = BODY[body] ?? BODY.athletic;
  const { shoulder: sh, waist, hip, neck } = b;
  const id = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;

  const armJoints = (s: Side): Point[] => [[100 + s * (sh - 5), 109], [100 + s * (sh + 2.5), 143], [100 + s * (sh + 5.5), s === 1 ? 175 : 176]];
  const armWidths = [b.arm * 1.02, b.arm * 0.82, b.arm * 0.56];
  // Weight on the left-hand leg; the other is eased out to the side.
  const hx = hip * 0.52;
  const legJoints = (s: Side): Point[] =>
    s === -1
      ? [[100 - hx, 181], [100 - hx - 0.5, 222], [100 - hx - 1, 263]]
      : [[100 + hx, 181], [100 + hx + 3.5, 221], [100 + hx + 5.5, 262]];
  const legWidths = [b.leg * 1.06, b.leg * 0.76, b.leg * 0.52];

  /** Torso outline. `pad` thickens it for bulky clothes, `hem` is where it ends. */
  const torso = (pad = 0, hem = 182) => {
    const half = (s: Side) => {
      const x = (dx: number) => n(100 + s * dx);
      return { x, sh: sh + pad, waist: waist + pad, hip: hip + pad };
    };
    const l = half(-1);
    const r = half(1);
    return `M${l.x(neck + 1)} 90 C${l.x(neck + 6)} 97 ${l.x(l.sh - 9)} 96 ${l.x(l.sh - 2)} 101 C${l.x(l.sh + 2)} 105 ${l.x(l.sh + 1)} 111 ${l.x(l.sh - 2)} 117
      C${l.x(l.sh - 5)} 130 ${l.x(l.waist)} 142 ${l.x(l.waist)} 155 C${l.x(l.waist)} 166 ${l.x(l.hip)} 169 ${l.x(l.hip)} ${hem}
      Q100 ${hem + 5} ${r.x(r.hip)} ${hem} C${r.x(r.hip)} 169 ${r.x(r.waist)} 166 ${r.x(r.waist)} 155 C${r.x(r.waist)} 142 ${r.x(r.sh - 5)} 130 ${r.x(r.sh - 2)} 117
      C${r.x(r.sh + 1)} 111 ${r.x(r.sh + 2)} 105 ${r.x(r.sh - 2)} 101 C${r.x(r.sh - 9)} 96 ${r.x(neck + 6)} 97 ${r.x(neck + 1)} 90 Q100 106 ${l.x(neck + 1)} 90 Z`;
  };
  /** Right-hand edge of the torso, for the rim light: the shoulder top and below the armpit, not against the arm. */
  const torsoEdge = (pad = 0, hem = 182) =>
    `M${100 + sh + pad - 9} 98 Q${100 + sh + pad + 1} 102 ${100 + sh + pad} 112 M${100 + waist + pad + 1} 143 Q${100 + waist + pad} 149 ${100 + waist + pad} 155 C${100 + waist + pad} 166 ${100 + hip + pad} 169 ${100 + hip + pad} ${hem}`;
  /** Waistband to crotch; joins the tops of both legs. */
  const pelvis = `M${n(100 - hip + 0.5)} 170 Q100 175 ${n(100 + hip - 0.5)} 170 C${n(100 + hip + 1)} 178 ${n(100 + hip)} 184 ${n(100 + hip - 2)} 188 L102 193 Q100 195 98 193 L${n(100 - hip + 2)} 188 C${n(100 - hip)} 184 ${n(100 - hip - 1)} 178 ${n(100 - hip + 0.5)} 170 Z`;

  const ankle = (s: Side) => ({ x: legJoints(s)[2][0], w: b.leg * 0.62 + 1.2 });
  /** A shoe around one ankle. `top` is the height of the collar. */
  const shoe = (s: Side, top = 257, chunk = 0) => {
    const { x, w } = ankle(s);
    const p = (dx: number) => n(x + s * dx);
    return `M${p(-w)} ${top} C${p(-w - 0.5)} 264 ${p(-w - 2 - chunk)} 268 ${p(-w - 1 - chunk)} 272 Q${p(-w)} 276 ${p(0)} 276 L${p(w + 3 + chunk)} 276 C${p(w + 9 + chunk)} 274 ${p(w + 7 + chunk)} 267 ${p(w + 2)} 265 C${p(w)} 263 ${p(w)} 260 ${p(w)} ${top} Q${p(0)} ${top + 3} ${p(-w)} ${top} Z`;
  };
  const sole = (s: Side, top = 272, bottom = 278, chunk = 0) => {
    const { x, w } = ankle(s);
    const p = (dx: number) => n(x + s * dx);
    return `M${p(-w - 1.5 - chunk)} ${top} Q${p(0)} ${top + 1.5} ${p(w + 7 + chunk)} ${top - 1} Q${p(w + 9 + chunk)} ${bottom - 2} ${p(w + 4 + chunk)} ${bottom} L${p(-w + 0.5 - chunk)} ${bottom} Q${p(-w - 2 - chunk)} ${bottom - 2} ${p(-w - 1.5 - chunk)} ${top} Z`;
  };

  return {
    ...b,
    id,
    url,
    /** Fine folds, seams and stitching are skipped on thumbnails. */
    detail: size >= 72,
    arm: (s: Side, to = 1, pad = 0, from = 0) => limb(armJoints(s), armWidths, from, to, pad),
    leg: (s: Side, to = 1, pad = 0, from = 0) => limb(legJoints(s), legWidths, from, to, pad),
    armPoint: (s: Side, t: number) => along(armJoints(s), armWidths, t),
    legPoint: (s: Side, t: number) => along(legJoints(s), legWidths, t),
    wrist: (s: Side) => ({ x: armJoints(s)[2][0], y: armJoints(s)[2][1], w: armWidths[2], angle: -s * 6 }),
    torso,
    torsoEdge,
    pelvis,
    ankle,
    shoe,
    sole,
  };
}

export type Rig = ReturnType<typeof makeRig>;

// ---------------------------------------------------------------------------
// Shared shading
// ---------------------------------------------------------------------------

type Stop = [number, string, number];

function stops(list: Stop[]) {
  return list.map(([offset, color, opacity], i) => <stop key={i} offset={`${offset}%`} stopColor={color} stopOpacity={opacity} />);
}

export function RigDefs({ rig }: { rig: Rig }) {
  return (
    <>
      {/* Rounded forms: lit on the left, core shadow on the right with a little bounce light at the edge. */}
      <linearGradient id={rig.id("vol")} x1="0" y1="0" x2="1" y2="0.28">
        {stops([[0, "#000000", 0.08], [20, "#ffffff", 0.2], [44, "#ffffff", 0], [62, "#000000", 0.04], [88, "#000000", 0.38], [100, "#000000", 0.26]])}
      </linearGradient>
      {/* Domes and other ball-like forms. */}
      <radialGradient id={rig.id("ball")} cx="0.36" cy="0.28" r="0.78">
        {stops([[0, "#ffffff", 0.3], [42, "#ffffff", 0], [62, "#000000", 0], [100, "#000000", 0.4]])}
      </radialGradient>
      {/* Soft patches for ambient occlusion and highlights. */}
      <radialGradient id={rig.id("ao")}>{stops([[0, "#000000", 0.5], [55, "#000000", 0.28], [100, "#000000", 0]])}</radialGradient>
      <radialGradient id={rig.id("lit")}>{stops([[0, "#ffffff", 0.45], [100, "#ffffff", 0]])}</radialGradient>
    </>
  );
}

/** A filled shape with volume: the flat colour, then the shading laid over it. */
export function Solid({ rig, d, fill, shade = "vol", line = 0.3, fillOpacity }: { rig: Rig; d: string; fill: string; shade?: "vol" | "ball"; line?: number; fillOpacity?: number }) {
  return (
    <>
      <path d={d} fill={fill} fillOpacity={fillOpacity} />
      <path d={d} fill={rig.url(shade)} stroke="#000000" strokeOpacity={line} strokeWidth="0.7" />
    </>
  );
}

export function Soft({ rig, cx, cy, rx, ry, kind = "ao", opacity = 1 }: { rig: Rig; cx: number; cy: number; rx: number; ry: number; kind?: "ao" | "lit"; opacity?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={rig.url(kind)} opacity={opacity} />;
}

/** Coloured light catching the right-hand edge of a form. */
export function Rim({ d, color }: { d: string; color: string }) {
  return <path d={d} fill="none" stroke={color} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />;
}

// ---------------------------------------------------------------------------
// Garments
// ---------------------------------------------------------------------------

/**
 * A top that fits the body: sleeves, torso and folds. `children` are drawn clipped to the torso, so stripes and
 * panels can be drawn generously and never spill over the edge.
 */
export function Top({
  rig,
  color,
  skin,
  accent,
  sleeve = 1,
  sleeveColor = color,
  cuff,
  pad = 0,
  hem = 182,
  children,
}: {
  rig: Rig;
  color: string;
  skin: string;
  accent: string;
  /** How far down the arm the sleeve reaches: 0 is sleeveless, 1 reaches the wrist. */
  sleeve?: number;
  sleeveColor?: string;
  cuff?: string;
  pad?: number;
  hem?: number;
  children?: ReactNode;
}) {
  const clip = rig.id("torso");
  const body = rig.torso(pad, hem);
  const fold = darken(color, 0.55);
  return (
    <g>
      {SIDES.map((s) => (
        <g key={s}>
          {sleeve < 1 ? <Solid rig={rig} d={rig.arm(s).d} fill={skin} /> : null}
          {sleeve > 0 ? <Solid rig={rig} d={rig.arm(s, sleeve, 0.9 + pad).d} fill={sleeveColor} /> : null}
          {cuff && sleeve > 0 ? <Solid rig={rig} d={rig.arm(s, sleeve, 1.3 + pad, sleeve - 0.09).d} fill={cuff} /> : null}
          {rig.detail && sleeve === 1 ? <ElbowFolds rig={rig} s={s} color={darken(sleeveColor, 0.55)} /> : null}
          {s === 1 ? <Rim d={(sleeve > 0 ? rig.arm(s, sleeve, 0.9 + pad) : rig.arm(s)).edge} color={accent} /> : null}
        </g>
      ))}
      <clipPath id={clip}>
        <path d={body} />
      </clipPath>
      <path d={body} fill={color} />
      <g clipPath={rig.url("torso")}>
        {children}
        {/* chest and side shading */}
        <Soft rig={rig} cx={100 - rig.shoulder * 0.45} cy={119} rx={rig.shoulder * 0.5} ry={13} kind="lit" opacity={0.3} />
        <Soft rig={rig} cx={100} cy={137} rx={rig.shoulder * 0.8} ry={6} opacity={0.35} />
        <Soft rig={rig} cx={100 - rig.shoulder} cy={124} rx={9} ry={22} opacity={0.6} />
        <Soft rig={rig} cx={100 + rig.shoulder} cy={124} rx={10} ry={24} opacity={0.8} />
      </g>
      <path d={body} fill={rig.url("vol")} stroke="#000000" strokeOpacity="0.35" strokeWidth="0.7" />
      {rig.detail ? (
        <g fill="none" stroke={fold} strokeLinecap="round" opacity="0.5">
          <path d={`M${100 - rig.waist} 151 q7 1 12 5 M${100 - rig.waist} 160 q6 -1 10 1 M${100 + rig.waist} 154 q-8 1 -13 5 M${100 + rig.waist} 163 q-6 0 -9 2`} strokeWidth="1.1" />
          <path d={`M${100 - rig.shoulder + 6} 112 q4 6 3 14 M${100 + rig.shoulder - 6} 112 q-4 6 -3 14`} strokeWidth="0.9" />
        </g>
      ) : null}
      <Rim d={rig.torsoEdge(pad, hem)} color={accent} />
    </g>
  );
}

function ElbowFolds({ rig, s, color }: { rig: Rig; s: Side; color: string }) {
  const { p, w } = rig.armPoint(s, 0.5);
  return <path d={`M${p[0] - w * 0.8} ${p[1] - 2} q${w * 0.7} 3 ${w * 1.3} 0 M${p[0] - w * 0.6} ${p[1] + 2.5} q${w * 0.6} 2 ${w} 0`} stroke={color} strokeWidth="0.8" fill="none" opacity="0.6" />;
}

/** Legwear that fits the body. `length` below 1 leaves bare shins; `children` are clipped to the garment. */
export function Pants({ rig, color, skin, accent, length = 1, pad = 0, children }: { rig: Rig; color: string; skin: string; accent: string; length?: number; pad?: number; children?: ReactNode }) {
  const clip = rig.id("legs");
  const legs = SIDES.map((s) => rig.leg(s, length, pad));
  const fold = darken(color, 0.55);
  return (
    <g>
      {length < 1 ? SIDES.map((s) => <Solid key={s} rig={rig} d={rig.leg(s).d} fill={skin} />) : null}
      <clipPath id={clip}>
        {[rig.pelvis, ...legs.map((l) => l.d)].map((d, i) => <path key={i} d={d} />)}
      </clipPath>
      {legs.map((l, i) => <Solid key={i} rig={rig} d={l.d} fill={color} />)}
      <path d={rig.pelvis} fill={color} />
      <path d={rig.pelvis} fill={rig.url("vol")} />
      <g clipPath={rig.url("legs")}>
        {children}
        {/* occlusion under the hem of the top and between the legs */}
        <Soft rig={rig} cx={100} cy={181} rx={rig.hip + 6} ry={7} />
        <Soft rig={rig} cx={100} cy={204} rx={4} ry={24} />
      </g>
      <path d={`M100 184 L100 194`} stroke={fold} strokeWidth="0.8" opacity="0.7" />
      {rig.detail
        ? SIDES.map((s) => {
            const knee = rig.legPoint(s, 0.5);
            const [x, y, w] = [knee.p[0], knee.p[1], knee.w];
            return (
              <g key={s} fill="none" stroke={fold} strokeLinecap="round" opacity="0.55">
                {length > 0.6 ? <path d={`M${x - w * 0.75} ${y - 2} q${w * 0.7} 3 ${w * 1.4} -1 M${x - w * 0.5} ${y + 3.5} q${w * 0.6} 2.5 ${w * 1.1} 0.5`} strokeWidth="0.9" /> : null}
                <path d={`M${x + s * (w * 0.8)} 186 q${-s * w * 0.6} 6 ${-s * w * 1.3} 7`} strokeWidth="0.9" />
              </g>
            );
          })
        : null}
      <Rim d={legs[1].edge} color={accent} />
    </g>
  );
}

/** A pair of shoes on the two ankles. `children` draws each shoe's trim. */
export function Shoes({
  rig,
  color,
  accent,
  sole,
  top = 257,
  chunk = 0,
  children,
}: {
  rig: Rig;
  color: string;
  accent: string;
  sole: string;
  top?: number;
  chunk?: number;
  children?: (s: Side, x: number, w: number) => ReactNode;
}) {
  return (
    <g>
      {SIDES.map((s) => {
        const { x, w } = rig.ankle(s);
        const p = (dx: number) => x + s * dx;
        return (
          <g key={s}>
            <Solid rig={rig} d={rig.shoe(s, top, chunk)} fill={color} />
            {/* toe cap and highlight */}
            <path d={`M${p(w + 7 + chunk)} 271 C${p(w + 5)} 266 ${p(w - 1)} 265 ${p(1)} 268`} stroke={darken(color, 0.35)} strokeWidth="0.8" fill="none" />
            <Soft rig={rig} cx={p(w * 0.8)} cy={268} rx={4} ry={2.5} kind="lit" />
            {children?.(s, x, w)}
            <Solid rig={rig} d={rig.sole(s, 272, 278, chunk)} fill={sole} />
            {s === 1 ? <Rim d={`M${p(w)} ${top} C${p(w)} 263 ${p(w)} 263 ${p(w + 2)} 265 C${p(w + 7 + chunk)} 267 ${p(w + 9 + chunk)} 274 ${p(w + 3 + chunk)} 276`} color={accent} /> : null}
          </g>
        );
      })}
    </g>
  );
}
