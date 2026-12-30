import { useId, type ReactNode } from "react";

/*
 * Profile badges drawn as small vector emblems. The badge artwork PNGs are large posters that turn into dark blobs at
 * icon size, so each badge has its own silhouette and colours here, taken from its artwork's motif. The artwork itself
 * is still shown large in the badge's detail view (profile-badge-strip.tsx).
 */

type Stops = readonly [light: string, mid: string, dark: string];

const metal = {
  gold: ["#fff1a8", "#f5b81f", "#a86a08"],
  silver: ["#ffffff", "#c3cbda", "#6f7890"],
  copper: ["#ffd0a1", "#e07b2c", "#8c3d0e"],
  bronze: ["#f7c9a0", "#b9713d", "#6b3815"],
  steel: ["#cfe4ff", "#5c86bd", "#27466f"],
  blue: ["#8fe0ff", "#1f8df0", "#0b3f94"],
  fuchsia: ["#ffc2f4", "#e238c8", "#86106f"],
  green: ["#8af0a4", "#1fa353", "#0b572c"],
  red: ["#ff8a73", "#cf2a22", "#6d0d0b"],
  violet: ["#e2b8ff", "#9a45f0", "#491790"],
  ice: ["#ffffff", "#9fdcff", "#3b83c4"],
  gem: ["#ffe08a", "#ff7a1a", "#b52c05"],
  navy: ["#2b4677", "#152647", "#0a1228"],
} satisfies Record<string, Stops>;

type MetalName = keyof typeof metal;
/** Gives the fill for a metal, unique to this badge on the page. */
type Paint = (name: MetalName) => string;

/** A toothed wheel around (16,16). */
function cogPath(teeth: number, outer: number, inner: number) {
  const step = (Math.PI * 2) / teeth;
  const point = (radius: number, angle: number) => `${(16 + radius * Math.sin(angle)).toFixed(2)} ${(16 - radius * Math.cos(angle)).toFixed(2)}`;
  const points = Array.from({ length: teeth }, (_, index) => {
    const start = index * step;
    return [point(inner, start - step * 0.32), point(outer, start - step * 0.2), point(outer, start + step * 0.2), point(inner, start + step * 0.32)];
  }).flat();
  return `M${points.join("L")}Z`;
}

/** A seal edge around (16,16) made of round scallops. */
function scallopPath(bumps: number, radius: number) {
  const step = (Math.PI * 2) / bumps;
  const point = (index: number) => `${(16 + radius * Math.sin(index * step)).toFixed(2)} ${(16 - radius * Math.cos(index * step)).toFixed(2)}`;
  const arc = (radius * Math.sin(step / 2) * 1.08).toFixed(2);
  return `M${point(0)}${Array.from({ length: bumps }, (_, index) => `A${arc} ${arc} 0 0 1 ${point(index + 1)}`).join("")}Z`;
}

const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

const coin = (paint: Paint, x: number, y: number) => (
  <g key={`${x}-${y}`} stroke="#6e4304" strokeWidth=".8">
    <path d={`M${x - 7} ${y}v2.4c0 1.55 3.1 2.8 7 2.8s7-1.25 7-2.8V${y}z`} fill={paint("gold")} />
    <ellipse cx={x} cy={y} rx="7" ry="2.8" fill="#ffd95a" />
  </g>
);

/** One emblem per badge key in lib/brand-badges.ts (tests/badge-emblem.test.ts fails if one is missing). */
export const badgeEmblems: Record<string, (paint: Paint) => ReactNode> = {
  // A crown over a gold-rimmed shield.
  owner: (paint) => (
    <>
      <path d="M5 13h22v7c0 6-5.500 9.500-11 11.200C10.500 29.500 5 26 5 20z" fill={paint("navy")} stroke={paint("gold")} strokeWidth="2.2" />
      <path d="M3.5 17L2 3.500l7.800 6L16 1l6.200 8.500 7.800-6L28.500 17z" fill={paint("gold")} stroke="#7a4a03" strokeWidth="1" strokeLinejoin="round" />
      <path d="M4.800 14.200h22.4" stroke="#fff5c2" strokeWidth="1.2" />
      <path d="M16 19.500l3 3.800-3 3.800-3-3.800z" fill={paint("gold")} />
    </>
  ),
  // A solid gold shield with a star.
  admin: (paint) => (
    <>
      <path d="M16 1.500l13 4.500v10c0 7.500-6 12.200-13 14.700C9 28.200 3 23.500 3 16V6z" fill={paint("gold")} stroke="#7a4a03" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M4.800 7.300L16 3.400l11.2 3.900" {...line} stroke="#fff5c2" strokeWidth="1" />
      <path d="M16 7.500l2.650 5.600 6.050.75-4.450 4.200 1.150 6.050L16 21.100l-5.400 3 1.150-6.050-4.450-4.200 6.050-.75z" fill={paint("navy")} />
    </>
  ),
  // A copper cog with code brackets.
  developer: (paint) => (
    <>
      <path d={cogPath(10, 15.2, 12.4)} fill={paint("copper")} stroke="#6b2d08" strokeWidth=".9" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="9.6" fill="#24120a" stroke="#ffb774" strokeWidth=".8" />
      <path d="M11.600 12.500L8.200 16l3.4 3.500M20.400 12.500l3.4 3.500-3.4 3.500M17.600 11.500l-3.2 9" {...line} stroke="#ffd9b0" strokeWidth="1.9" />
    </>
  ),
  // A silver medallion with a violet face and an infinity sign.
  founder: (paint) => (
    <>
      <path d="M16 .8l10.700 4.500L31.200 16l-4.500 10.700L16 31.2 5.300 26.700.8 16 5.3 5.300z" fill={paint("silver")} stroke="#4b5268" strokeWidth=".9" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="11" fill={paint("violet")} stroke="#eef1f8" strokeWidth="1" />
      <path d="M16 16c-2-2.600-3.300-3.800-5-3.800a3.8 3.800 0 000 7.600c1.7 0 3-1.2 5-3.8s3.3-3.800 5-3.8a3.8 3.800 0 010 7.600c-1.7 0-3-1.2-5-3.8z" {...line} stroke="#fff" strokeWidth="2.3" />
    </>
  ),
  // Two stacks of gold coins with a sparkle: unlike VIP's medallion in outline as well as meaning.
  investor: (paint) => (
    <>
      {[25, 20.6].map((y) => coin(paint, 10, y))}
      {[26, 21.6, 17.2, 12.800].map((y) => coin(paint, 22, y))}
      <path d="M9 3l1.700 4.800L15.500 9.500l-4.800 1.700L9 16l-1.700-4.800L2.500 9.500l4.800-1.700z" fill="#fff3b0" stroke="#b77a0a" strokeWidth=".7" />
    </>
  ),
  // A beaded gold medallion, crowned, lettered VIP.
  vip: (paint) => (
    <>
      <circle cx="16" cy="18.500" r="12.500" fill={paint("gold")} stroke="#7a4a03" strokeWidth="1" />
      <circle cx="16" cy="18.500" r="10.800" fill="none" stroke="#fff0a6" strokeWidth="1.1" strokeDasharray=".1 2.6" strokeLinecap="round" />
      <circle cx="16" cy="18.500" r="9" fill="#4a2305" />
      <path d="M9.500 9L8.500 1.500l4.3 3L16 .5l3.2 4 4.3-3-1 7.500z" fill={paint("gold")} stroke="#7a4a03" strokeWidth=".9" strokeLinejoin="round" />
      <path d="M8.600 15l2.7 7 2.7-7M16.600 15v7M19.600 22v-7h1.9a2.1 2.100 0 010 4.200h-1.9" {...line} stroke="#ffe27a" strokeWidth="1.8" />
    </>
  ),
  // A silver-rimmed green shield with the scales of justice.
  moderator: (paint) => (
    <>
      <path d="M2.500 4.500C7 4.500 12 3.500 16 1.500c4 2 9 3 13.500 3V16c0 8-7 12.500-13.500 14.7C9.500 28.500 2.500 24 2.500 16z" fill={paint("green")} stroke={paint("silver")} strokeWidth="2" strokeLinejoin="round" />
      <path d="M16 8v15M11.500 23.500h9M8 11h16M8 11l-3 6.500M8 11l3 6.500M24 11l-3 6.500M24 11l3 6.500" {...line} stroke="#f2fff5" strokeWidth="1.3" />
      <path d="M4.700 17.500h6.6a3.3 3 0 01-6.6 0zM20.700 17.500h6.6a3.3 3 0 01-6.6 0z" fill="#f2fff5" />
    </>
  ),
  // A blue-steel service shield with a cog.
  staff: (paint) => (
    <>
      <path d="M4 2.500h24V19c0 6-6 9.500-12 12-6-2.5-12-6-12-12z" fill={paint("steel")} stroke={paint("silver")} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M6 7.500h20" stroke="#e6f1ff" strokeWidth="1.400" />
      <g transform="translate(16 18) scale(.64) translate(-16 -16)">
        <path d={cogPath(8, 14, 10.5)} fill="#f1f6ff" stroke="#1d3559" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="16" cy="16" r="4.600" fill="#27466f" />
      </g>
    </>
  ),
  // A red medallion wreathed in gold laurel, topped with a flame of points.
  legend: (paint) => (
    <>
      <circle cx="16" cy="17" r="10" fill={paint("red")} stroke={paint("gold")} strokeWidth="1.8" />
      <g fill={paint("gold")} stroke="#7a4a03" strokeWidth=".5">
        {[40, 68, 96, 124, 152].flatMap((angle) =>
          [angle, -angle].map((turn) => (
            <ellipse key={turn} cx="16" cy="3.800" rx="3.800" ry="1.9" transform={`rotate(${turn + 180} 16 17) rotate(${turn > 0 ? 28 : -28} 16 3.8)`} />
          )),
        )}
      </g>
      <path d="M10 9.500L9 2l4.2 3.500L16 .5l2.800 5L23 2l-1 7.500z" fill={paint("gold")} stroke="#7a4a03" strokeWidth=".8" strokeLinejoin="round" />
      <path d="M16 12l1.600 3.300 3.6.500-2.600 2.500.650 3.6L16 20.200l-3.25 1.7.650-3.600-2.600-2.500 3.600-.500z" fill="#ffe889" />
    </>
  ),
  // A blue hexagon with a beta.
  "beta-user": (paint) => (
    <>
      <path d="M16 1l13 7.500v15L16 31 3 23.500v-15z" fill={paint("blue")} stroke="#062a66" strokeWidth="1" strokeLinejoin="round" />
      <path d="M16 3.600l10.7 6.200v12.4L16 28.400 5.300 22.200V9.800z" fill="none" stroke="#bdebff" strokeWidth=".9" />
      <path d="M11.500 26V11.500a4 4 0 014-4c2.3 0 4 1.5 4 3.7 0 2.3-1.700 3.8-4.200 3.800 3 0 5.4 1.5 5.4 4.200 0 2.5-1.900 4-4.400 4-1.900 0-3.600-.800-4.800-2.200" {...line} stroke="#fff" strokeWidth="2.4" />
    </>
  ),
  // A blue roundel with the brand N.
  member: (paint) => (
    <>
      <circle cx="16" cy="16" r="14.500" fill={paint("blue")} stroke="#062a66" strokeWidth="1" />
      <circle cx="16" cy="16" r="11.200" fill={paint("navy")} stroke="#bdebff" strokeWidth=".9" />
      <path d="M9.500 23V9h3.800l5.4 8.200V9h3.800v14h-3.8l-5.4-8.200V23z" fill={paint("silver")} />
    </>
  ),
  // A scalloped blue seal with a check.
  "verified-member": (paint) => (
    <>
      <path d={scallopPath(10, 13.8)} fill={paint("blue")} stroke="#0a3d8f" strokeWidth=".9" />
      <circle cx="16" cy="16" r="10.500" fill="none" stroke="#bdebff" strokeWidth=".8" />
      <path d="M9.800 16.400l4.2 4.200 8.200-8.700" {...line} stroke="#fff" strokeWidth="3.4" />
    </>
  ),
  // A purple rank insignia: a star over two chevrons.
  rep: (paint) => (
    <>
      <g fill={paint("violet")} stroke="#35106e" strokeWidth="1" strokeLinejoin="round">
        <path d="M3 14.500l13 7 13-7v6l-13 7-13-7z" />
        <path d="M3 22l13 7 13-7v2.500L16 31.500 3 24.500z" />
        <path d="M16 .8l3 6.1 6.7 1-4.85 4.7 1.150 6.7L16 16.150l-6 3.150 1.150-6.700L6.300 7.900l6.7-1z" />
      </g>
      <path d="M4.500 16.200L16 22.400l11.5-6.200" {...line} stroke="#ecd2ff" strokeWidth=".9" />
    </>
  ),
  // A round green stamp reading 18+.
  "age-verified": (paint) => (
    <>
      <circle cx="16" cy="16" r="14.500" fill={paint("green")} stroke="#084320" strokeWidth="1" />
      <circle cx="16" cy="16" r="11.600" fill="none" stroke="#d9ffe5" strokeWidth=".9" />
      <path d="M7.500 12.500L10 11v10M16.500 16a2.500 2.500 0 110-5 2.500 2.500 0 110 5 2.500 2.500 0 110 5 2.500 2.500 0 110-5zM24 13v6M21 16h6" {...line} stroke="#fff" strokeWidth="2" />
    </>
  ),
  // Two linked rings on a fuchsia diamond.
  partner: (paint) => (
    <>
      <path d="M16 .8L31.200 16 16 31.200.8 16z" fill={paint("fuchsia")} stroke="#5c0a4c" strokeWidth="1" strokeLinejoin="round" />
      <g fill="none" strokeWidth="2.400">
        <circle cx="12.500" cy="16" r="5.200" stroke="#fff" />
        <circle cx="19.500" cy="16" r="5.200" stroke="#ffd6f6" />
      </g>
    </>
  ),
  // A warm clapperboard with a star.
  creator: (paint) => (
    <>
      <path d="M3 8.500L27.500 2l1.700 6.300L4.700 14.800z" fill={paint("copper")} stroke="#6b2d08" strokeWidth=".9" strokeLinejoin="round" />
      <path d="M8.500 7.200l4.2 5.400M15.500 5.300l4.2 5.400M22.500 3.500l4.2 5.400" {...line} stroke="#fff1de" strokeWidth="1.800" />
      <path d="M4 14h25v14.500a2 2 0 01-2 2H6a2 2 0 01-2-2z" fill={paint("gem")} stroke="#6b2d08" strokeWidth=".9" />
      <path d="M16.500 16.500l1.800 3.800 4.1.500-3 2.900.8 4.1-3.700-2-3.700 2 .8-4.100-3-2.9 4.1-.500z" fill="#fff" />
    </>
  ),
  // Starter Core: a chunky bronze cog holding an orange gem.
  core: (paint) => (
    <>
      <path d={cogPath(6, 15.5, 11.8)} fill={paint("bronze")} stroke="#4d260c" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="8.800" fill="#2a1409" />
      <path d="M11.800 10.800h8.4l3 4.2L16 24.500 8.800 15z" fill={paint("gem")} stroke="#ffd08a" strokeWidth=".7" strokeLinejoin="round" />
      <path d="M8.800 15h14.4M11.800 10.800L13.500 15 16 24.500 18.500 15l1.7-4.200" {...line} stroke="#fff0c9" strokeWidth=".6" />
    </>
  ),
  // Plus Command: an icy crystal shard.
  plus: (paint) => (
    <>
      <g fill={paint("ice")} stroke="#2a6599" strokeWidth=".8" strokeLinejoin="round">
        <path d="M2 9l11 4.500-2.500 5zM30 12l-10 7-1.500-5.500zM6 27l5-10 3.500 4.500zM27 26l-9.500-3.5 3-5z" />
        <path d="M17.500.5L22 13l-7 18.500L10 16z" />
      </g>
      <path d="M17.500.5L16 14.500l-1 17M10 16l6-1.500 6-1.500" {...line} stroke="#fff" strokeWidth=".8" />
    </>
  ),
  // Elite Creator: a gold V with flame wings and a crown.
  elite: (paint) => (
    <>
      <path d="M.8 6.500C6 8 10 10 12.500 14l1 10C9 23 6 20.500 5.500 18l3 .5C5 16.500 3 14 2.800 11.500L6 13C3 11 1.200 9 .8 6.500zM31.200 6.500C26 8 22 10 19.500 14l-1 10c4.5-1 7.500-3.500 8-6l-3 .5c3.5-2 5.500-4.500 5.7-7L26 13c3-2 4.8-4 5.2-6.500z" fill={paint("copper")} stroke="#7a3106" strokeWidth=".7" strokeLinejoin="round" />
      <path d="M7.500 11h5.3L16 21l3.200-10h5.3L18 30.500h-4z" fill={paint("gold")} stroke="#7a4a03" strokeWidth=".9" strokeLinejoin="round" />
      <path d="M11 8.500L10 2l3.3 2.600L16 .8l2.700 3.8L22 2l-1 6.500z" fill={paint("gold")} stroke="#7a4a03" strokeWidth=".8" strokeLinejoin="round" />
    </>
  ),
  // Infinite League: a violet infinity, glowing, pierced by a spear.
  infinite: (paint) => {
    const loop = "M16 16c-2.800-3.800-4.800-5.600-7.3-5.600a5.6 5.600 0 000 11.2c2.5 0 4.5-1.8 7.3-5.6s4.800-5.600 7.3-5.6a5.6 5.600 0 010 11.2c-2.5 0-4.5-1.8-7.300-5.600z";
    return (
      <>
        <path d={loop} {...line} stroke="#b45cff" strokeOpacity=".35" strokeWidth="7" />
        <path d="M16 .8l3 7-3-1.3-3 1.3zM16 31.200l-2-5.200h4z" fill={paint("silver")} />
        <path d="M16 6.500v5M16 20.500V26" stroke="#d9c2ff" strokeWidth="1.600" />
        <path d={loop} {...line} stroke={paint("violet")} strokeWidth="4" />
        <path d={loop} {...line} stroke="#f3e4ff" strokeWidth="1.100" />
      </>
    );
  },
};

/** For a badge the app doesn't know yet: a plain medal. */
const fallbackEmblem = (paint: Paint) => (
  <>
    <circle cx="16" cy="16" r="13" fill={paint("silver")} stroke="#4b5268" strokeWidth="1" />
    <circle cx="16" cy="16" r="7" fill={paint("steel")} />
  </>
);

export function BadgeEmblem({ badgeKey, size = 24, className }: { badgeKey: string; size?: number; className?: string }) {
  // Gradient ids are per instance, so several badges on one page can't pick up each other's colours.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const used = new Set<MetalName>();
  const paint: Paint = (name) => {
    used.add(name);
    return `url(#nf-badge-${uid}-${name})`;
  };
  // Drawn first, so the gradients it asked for are known.
  const art = (badgeEmblems[badgeKey] ?? fallbackEmblem)(paint);

  return (
    // The size is set inline as well, so a global rule for images or icons can't stretch it.
    <svg viewBox="0 0 32 32" width={size} height={size} style={{ width: size, height: size }} className={className} aria-hidden="true" focusable="false">
      <defs>
        {[...used].map((name) => (
          <linearGradient key={name} id={`nf-badge-${uid}-${name}`} x1="0" y1="0" x2=".35" y2="1">
            <stop offset="0" stopColor={metal[name][0]} />
            <stop offset=".45" stopColor={metal[name][1]} />
            <stop offset="1" stopColor={metal[name][2]} />
          </linearGradient>
        ))}
      </defs>
      {art}
    </svg>
  );
}
