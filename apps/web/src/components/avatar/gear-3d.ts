import type * as THREE from "three";
import type { EquippedCosmetic } from "@/components/avatar/cosmetic-layers";

/**
 * The 3D shape of each worn item, keyed by catalog key, built from the same simple primitives as the avatar itself.
 * Each one follows its flat drawing (cosmetic-layers*.tsx): the silhouette, the item's colours and a detail or two.
 * Parts hang from the rig's own pivots, so they move with the body and fit all three body types.
 */

type Lib = typeof THREE;
type Pair<T> = [T, T];

export const SIZES = {
  slim: { torsoW: 0.34, torsoD: 0.22, arm: 0.052, leg: 0.078, hip: 0.3 },
  athletic: { torsoW: 0.4, torsoD: 0.25, arm: 0.062, leg: 0.09, hip: 0.36 },
  broad: { torsoW: 0.47, torsoD: 0.29, arm: 0.074, leg: 0.105, hip: 0.42 },
} as const;

/** The pivots and meshes of a built figure that gear attaches to or restyles. Pairs are [left, right] on screen. */
export type GearRig = {
  body: THREE.Group;
  head: THREE.Group;
  size: (typeof SIZES)[keyof typeof SIZES];
  shoulders: Pair<THREE.Group>;
  elbows: Pair<THREE.Group>;
  hips: Pair<THREE.Group>;
  knees: Pair<THREE.Group>;
  sleeves: Pair<THREE.Mesh>;
  shins: Pair<THREE.Mesh>;
  feet: Pair<THREE.Mesh>;
  /** The meshes of the hair style, all direct children of the head. */
  hair: THREE.Mesh[];
  skin: THREE.Material;
};

export function material(T: Lib, color: string, options: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new T.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...options });
}

export function place<M extends THREE.Object3D>(parent: THREE.Object3D, object: M, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

const SIDES = [-1, 1] as const;
/** Screen side (-1 or 1) to its place in a Pair. */
const at = (side: -1 | 1) => (side < 0 ? 0 : 1);

/** Everything one builder needs: the rig, the item's materials and a few shape helpers. */
function gearKit(T: Lib, rig: GearRig, item: EquippedCosmetic) {
  const base = item.color ?? "#64748b";
  const accent = item.metadata?.accent ?? item.color ?? "#2ea4ff";
  const made = new Map<string, THREE.MeshStandardMaterial>();
  /** One material per colour and finish for this item. */
  const paint = (color: string, options: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
    const id = color + JSON.stringify(options);
    let found = made.get(id);
    if (!found) {
      found = material(T, color, { roughness: 0.5, side: T.DoubleSide, ...options });
      made.set(id, found);
    }
    return found;
  };
  /** The colour darkened (below 1) or lifted (above 1). */
  const shade = (color: string, amount: number) => `#${new T.Color(color).multiplyScalar(amount).getHexString()}`;

  /** The colour mixed towards white, for metal that has to stand out from the cloth under it. */
  const lift = (color: string, amount: number) => `#${new T.Color(color).lerp(new T.Color("#ffffff"), amount).getHexString()}`;

  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) =>
    place(parent, new T.Mesh(geometry, mat), x, y, z);
  const box = (parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
    mesh(parent, new T.BoxGeometry(w, h, d), mat, x, y, z);
  const ball = (parent: THREE.Object3D, r: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
    mesh(parent, new T.SphereGeometry(r, 16, 12), mat, x, y, z);
  /** The top of a sphere, down to `theta` radians from the pole. */
  const dome = (parent: THREE.Object3D, r: number, theta: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
    mesh(parent, new T.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, theta), mat, x, y, z);
  const tube = (parent: THREE.Object3D, top: number, bottom: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, open = true) =>
    mesh(parent, new T.CylinderGeometry(top, bottom, h, 24, 1, open), mat, x, y, z);
  /** Part of a tube centred on the front, `arc` radians wide (visors and masks). */
  const front = (parent: THREE.Object3D, r: number, h: number, arc: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
    mesh(parent, new T.CylinderGeometry(r, r, h, 24, 1, true, -arc / 2, arc), mat, x, y, z);
  /** A `front` piece with shaped edges. `top` and `bottom` give each edge's height, from -1 (one side) to 1. */
  const mask = (parent: THREE.Object3D, r: number, arc: number, mat: THREE.Material, y: number, top: (u: number) => number, bottom: (u: number) => number) => {
    const geometry = new T.CylinderGeometry(r, r, 1, 32, 1, true, -arc / 2, arc);
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i += 1) {
      const u = Math.atan2(points.getX(i), points.getZ(i)) / (arc / 2);
      points.setY(i, points.getY(i) > 0 ? top(u) : bottom(u));
    }
    geometry.computeVertexNormals();
    return mesh(parent, geometry, mat, 0, y, 0);
  };
  /** A ring lying flat. With an `arc` below a full turn it is centred on the front. */
  const hoop = (parent: THREE.Object3D, r: number, thick: number, mat: THREE.Material, x = 0, y = 0, z = 0, arc = Math.PI * 2) => {
    const ring = mesh(parent, new T.TorusGeometry(r, thick, 8, 40, arc), mat, x, y, z);
    ring.rotation.set(Math.PI / 2, 0, (Math.PI - arc) / 2);
    return ring;
  };

  // The shirt is a tapered oval tube; these give its surface so details sit on it for every body type.
  const { torsoW, torsoD } = rig.size;
  const squash = (torsoD / torsoW) * 1.04;
  const radius = (y: number) => torsoW * 0.44 + (torsoW * 0.53 - torsoW * 0.44) * Math.max(0, Math.min(1, (y - 0.904) / 0.632));
  /** How far forward the shirt reaches at (x, y); the back is the same distance behind. */
  const chest = (x: number, y: number) => squash * Math.sqrt(Math.max(0, radius(y) ** 2 - x ** 2));
  /** A band right round the torso. */
  const band = (y: number, h: number, mat: THREE.Material, lift = 0.005) => {
    const ring = tube(rig.body, radius(y + h / 2) + lift, radius(y - h / 2) + lift, h, mat, 0, y, 0);
    ring.scale.z = squash;
    return ring;
  };
  /** A flat patch on the front of the shirt. */
  const badge = (w: number, h: number, mat: THREE.Material, x: number, y: number, tilt = 0) => {
    const piece = box(rig.body, w, h, 0.008, mat, x, y, chest(x, y) + 0.006);
    piece.rotation.set(0, Math.atan2(x, radius(y)) * 0.6, tilt);
    return piece;
  };
  /** A waistband just under the shirt. */
  const belt = (mat: THREE.Material, h = 0.035) => {
    const ring = tube(rig.body, rig.size.hip / 2 - 0.002, rig.size.hip / 2 - 0.006, h, mat, 0, 0.892, 0);
    ring.scale.z = 0.72;
    return ring;
  };
  /** Sleeves down to the wrist, over both arms. */
  const longSleeves = (upper: THREE.Material, lower: THREE.Material = upper, puff = 1) => {
    for (const side of SIDES) {
      const a = rig.size.arm * puff;
      mesh(rig.shoulders[at(side)], new T.CapsuleGeometry(a * 1.16, 0.2, 4, 12), upper, 0, -0.2, 0);
      mesh(rig.elbows[at(side)], new T.CapsuleGeometry(a * 1.06, 0.17, 4, 12), lower, 0, -0.155, 0);
    }
  };
  /** A round rod running from one point to another (horns). */
  const rod = (parent: THREE.Object3D, from: number[], to: number[], start: number, end: number, mat: THREE.Material) => {
    const way = new T.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const piece = mesh(parent, new T.CylinderGeometry(end, start, way.length(), 14), mat, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
    piece.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize());
    return piece;
  };
  /** A hood lying behind the neck. */
  const hood = (mat: THREE.Material) => {
    mesh(rig.body, new T.SphereGeometry(0.115, 20, 14), mat, 0, 1.52, -0.095).scale.set(1.2, 0.72, 0.75);
  };

  return { T, rig, item, base, accent, paint, shade, lift, mesh, box, ball, dome, tube, front, mask, rod, hoop, radius, chest, band, badge, belt, longSleeves, hood, squash };
}

type Kit = ReturnType<typeof gearKit> & { mat: THREE.Material; trim: THREE.Material };
type Builder = (kit: Kit) => void;

/** Flat shapes drawn with the same numbers as the 2D art (catalog space), so wings and capes match it. */
const SCALE = 0.006;
const flatX = (x: number) => (x - 100) * SCALE;
const flatY = (y: number) => (148 - y) * SCALE;

/** Both sides of a wing pair: flat shards or feathers, swept a little back, with lit leading edges. */
function wingPair({ T, rig, mesh, chest }: Kit, shapes: number[][], curved: boolean, skin: THREE.Material, edge: THREE.Material) {
  for (const side of SIDES) {
    const px = (x: number) => flatX(x) * -side;
    const outlines = shapes.map((n) => {
      const shape = new T.Shape().moveTo(px(n[0]), flatY(n[1]));
      if (curved) for (let i = 2; i < n.length; i += 4) shape.quadraticCurveTo(px(n[i]), flatY(n[i + 1]), px(n[i + 2]), flatY(n[i + 3]));
      else for (let i = 2; i < n.length; i += 2) shape.lineTo(px(n[i]), flatY(n[i + 1]));
      return shape;
    });
    const wing = place(rig.body, new T.Group(), 0, 1.3, -chest(0, 1.3) - 0.03);
    wing.rotation.y = side * 0.3;
    mesh(wing, new T.ShapeGeometry(outlines, 10), skin);
    for (const n of shapes) {
      const from = new T.Vector3(px(n[0]), flatY(n[1]), 0);
      const to = curved ? new T.Vector3(px(n[4]), flatY(n[5]), 0) : new T.Vector3(px(n[2]), flatY(n[3]), 0);
      const line = curved
        ? new T.QuadraticBezierCurve3(from, new T.Vector3(px(n[2]), flatY(n[3]), 0), to)
        : new T.LineCurve3(from, to);
      mesh(wing, new T.TubeGeometry(line, 16, 0.008, 6), edge);
    }
  }
}

const tops: Record<string, Builder> = {
  // Black hoodie, pocket, drawstrings and the gold V.
  "top-vexora-hoodie": ({ mat, paint, accent, base, shade, badge, band, longSleeves, hood, chest, box, rig }) => {
    const gold = paint(accent, { emissive: accent, emissiveIntensity: 0.25 });
    longSleeves(mat);
    hood(paint(shade(base, 1.8)));
    box(rig.body, 0.2, 0.1, 0.02, paint(shade(base, 0.6)), 0, 1.05, chest(0.08, 1.05) + 0.004);
    for (const side of SIDES) {
      badge(0.012, 0.09, gold, side * 0.032, 1.445);
      badge(0.022, 0.1, gold, side * 0.026, 1.29, side * -0.45);
    }
    band(0.93, 0.02, gold);
  },
  // Open jacket over a pale liner, with neon bands and a dark hem.
  "top-neon-drift-jacket": ({ mat, trim, paint, base, shade, badge, band, longSleeves, hoop, rig }) => {
    longSleeves(mat);
    badge(0.055, 0.5, paint(shade(base, 3)), 0, 1.24);
    band(1.34, 0.022, trim);
    band(1.22, 0.012, trim);
    band(0.945, 0.055, paint(shade(base, 0.45)), 0.007);
    hoop(rig.body, 0.085, 0.022, paint(shade(base, 0.6)), 0, 1.545, 0);
  },
  // Tee with a pale collar, sleeve cuffs and the forge triangle.
  "top-squad-tee": ({ T, rig, paint, base, shade, mesh, chest, badge, hoop }) => {
    const light = paint(shade(base, 2.2));
    hoop(rig.body, 0.068, 0.012, light, 0, 1.54, 0);
    mesh(rig.body, new T.ConeGeometry(0.05, 0.08, 3), light, 0, 1.33, chest(0, 1.33)).scale.z = 0.2;
    badge(0.11, 0.014, light, 0, 1.25);
    for (const side of SIDES) hoop(rig.shoulders[at(side)], rig.size.arm * 1.22, 0.008, light, 0, -0.125, 0);
  },
  // Yoke, side stripes and a big 7.
  "top-esports-jersey": ({ trim, paint, base, shade, badge, band, hoop, rig }) => {
    band(1.45, 0.11, paint(shade(base, 1.5)));
    hoop(rig.body, 0.07, 0.012, trim, 0, 1.54, 0);
    for (const side of SIDES) badge(0.022, 0.42, trim, side * rig.size.torsoW * 0.34, 1.17);
    badge(0.085, 0.022, trim, 0, 1.31);
    badge(0.022, 0.13, trim, 0.008, 1.245, -0.4);
  },
  // Hood, long sleeves and lit circuit traces.
  "top-circuit-hoodie": ({ mat, trim, ball, chest, badge, longSleeves, hood, rig }) => {
    longSleeves(mat);
    hood(mat);
    for (const side of SIDES) {
      badge(0.01, 0.24, trim, side * 0.085, 1.1);
      badge(0.01, 0.13, trim, side * 0.055, 1.27, side * -0.7);
      ball(rig.body, 0.016, trim, side * 0.035, 1.32, chest(0.035, 1.32));
    }
  },
  // Plaid button-up: dark broad stripes, pale thin ones, collar and buttons.
  "top-basecamp-flannel": ({ trim, paint, base, shade, badge, band, longSleeves, mat }) => {
    const dark = paint(shade(base, 0.35));
    longSleeves(mat);
    band(1.33, 0.045, dark);
    band(1.12, 0.045, dark);
    band(1.23, 0.008, trim);
    for (const side of SIDES) {
      badge(0.03, 0.5, dark, side * 0.09, 1.22);
      badge(0.085, 0.035, dark, side * 0.045, 1.485, side * 0.55);
    }
    badge(0.014, 0.4, dark, 0, 1.2);
    badge(0.014, 0.014, trim, 0, 1.39).position.z += 0.006;
  },
  // Collared polo with a chest band and short cuffed sleeves.
  "top-stripe-polo": ({ trim, badge, band, hoop, rig }) => {
    band(1.26, 0.075, trim);
    for (const side of SIDES) {
      badge(0.09, 0.035, trim, side * 0.045, 1.49, side * 0.5);
      hoop(rig.shoulders[at(side)], rig.size.arm * 1.22, 0.01, trim, 0, -0.125, 0);
    }
    badge(0.022, 0.11, trim, 0, 1.415);
  },
  // Sleeveless: bare arms, trimmed neck and hem, two chevrons.
  "top-arena-tank": ({ trim, badge, band, hoop, rig }) => {
    for (const sleeve of rig.sleeves) sleeve.material = rig.skin;
    hoop(rig.body, 0.095, 0.014, trim, 0, 1.535, 0);
    band(0.93, 0.025, trim);
    for (const y of [1.28, 1.22]) for (const side of SIDES) badge(0.06, 0.015, trim, side * 0.024, y, side * -0.5);
  },
  // Dark green body, contrast sleeves, ribbed hem and a chest letter.
  "top-varsity-bomber": ({ trim, paint, base, shade, badge, band, longSleeves, hoop, rig }) => {
    const dark = paint(shade(base, 0.45));
    longSleeves(trim);
    for (const sleeve of rig.sleeves) sleeve.material = trim;
    band(0.945, 0.07, dark, 0.008);
    band(0.945, 0.012, trim, 0.011);
    hoop(rig.body, 0.078, 0.02, dark, 0, 1.54, 0);
    badge(0.01, 0.46, trim, 0, 1.23);
    badge(0.02, 0.085, trim, -0.095, 1.34);
    badge(0.055, 0.02, trim, -0.072, 1.375);
    badge(0.04, 0.018, trim, -0.078, 1.34);
  },
  // Puffy quilting round the body and arms, tall collar, front zip.
  "top-frostline-puffer": ({ mat, trim, paint, base, shade, badge, hoop, longSleeves, radius, squash, tube, rig }) => {
    const puff = paint(shade(base, 1.15), { roughness: 0.8 });
    for (const y of [1.36, 1.19, 1.02]) hoop(rig.body, radius(y) - 0.012, 0.038, puff, 0, y, 0).scale.y = squash * 1.05;
    longSleeves(mat, mat, 1.16);
    for (const side of SIDES) hoop(rig.shoulders[at(side)], rig.size.arm * 1.2, 0.02, puff, 0, -0.22, 0);
    tube(rig.body, 0.082, 0.1, 0.1, mat, 0, 1.56, 0);
    badge(0.014, 0.52, trim, 0, 1.23).position.z += 0.03;
  },
  // Plate vest over dark sleeves: shoulder guards and a molten core.
  "top-ember-vest": ({ T, mat, paint, base, accent, shade, mesh, chest, band, dome, hoop, rig }) => {
    const dark = paint(shade(base, 0.45), { metalness: 0.45 });
    const molten = paint(accent, { emissive: accent, emissiveIntensity: 0.8 });
    for (const sleeve of rig.sleeves) sleeve.material = dark;
    band(1.1, 0.04, dark, 0.012);
    band(1.01, 0.04, dark, 0.012);
    mesh(rig.body, new T.OctahedronGeometry(0.06), molten, 0, 1.3, chest(0, 1.3)).scale.set(0.85, 1.2, 0.45);
    for (const side of SIDES) {
      const guard = rig.shoulders[at(side)];
      dome(guard, rig.size.arm * 1.8, 1.5, mat, side * 0.012, -0.025, 0);
      hoop(guard, rig.size.arm * 1.8, 0.009, molten, side * 0.012, -0.022, 0);
    }
  },
  // Long flowing robe: skirt, two northern-light ribbons, wide cuffs and a sash.
  "top-aurora-robe": ({ mat, trim, paint, shade, base, badge, band, tube, hoop, longSleeves, squash, rig }) => {
    const hem = rig.size.hip * 0.72;
    tube(rig.body, rig.size.torsoW * 0.46, hem, 0.76, mat, 0, 0.63, 0).scale.z = squash * 1.15;
    const violet = paint("#c084fc", { emissive: "#c084fc", emissiveIntensity: 0.5 });
    for (const [y, r, ribbon, lean] of [[0.53, hem * 0.89, trim, 0.22], [0.39, hem * 0.97, violet, -0.18]] as const) {
      const wave = hoop(rig.body, r, 0.011, ribbon, 0, y, 0);
      wave.rotation.y = lean;
      wave.scale.y = squash * 1.15;
    }
    longSleeves(mat);
    for (const side of SIDES) {
      tube(rig.elbows[at(side)], rig.size.arm * 1.1, rig.size.arm * 2, 0.13, paint(shade(base, 1.6)), 0, -0.23, 0);
      badge(0.016, 0.24, trim, side * 0.035, 1.43, side * -0.33);
    }
    band(1, 0.06, trim, 0.012);
  },
};

/** A knee plate wrapped round the front of the leg, peaked at the top and pointed underneath. */
function kneeCap(mask: Kit["mask"], knee: THREE.Group, leg: number, plate: THREE.Material) {
  mask(knee, leg * 1.12 + 0.012, 2.1, plate, -0.005, (u) => 0.062 - 0.03 * Math.min(1, Math.abs(u) * 1.5), (u) => -0.068 + 0.05 * Math.min(1, Math.abs(u) * 1.3));
}

const bottoms: Record<string, Builder> = {
  // Cargo pockets with flaps and a strap round each knee.
  "bottom-tactical-pants": ({ paint, base, shade, box, hoop, belt, rig }) => {
    const pocket = paint(shade(base, 0.6));
    const flap = paint(shade(base, 2.2));
    const l = rig.size.leg * 1.12;
    for (const side of SIDES) {
      box(rig.hips[at(side)], 0.035, 0.13, 0.1, pocket, side * l, -0.24, 0.01);
      box(rig.hips[at(side)], 0.042, 0.022, 0.11, flap, side * l, -0.175, 0.01);
      hoop(rig.knees[at(side)], rig.size.leg + 0.004, 0.015, pocket, 0, -0.06, 0);
    }
    belt(pocket, 0.045);
  },
  // Joggers with a stripe down each side and ankle cuffs.
  "bottom-track-pants": ({ trim, paint, base, shade, box, tube, rig }) => {
    for (const side of SIDES) {
      box(rig.hips[at(side)], 0.014, 0.36, 0.03, trim, side * rig.size.leg * 1.12, -0.22, 0);
      box(rig.knees[at(side)], 0.014, 0.32, 0.03, trim, side * rig.size.leg, -0.2, 0);
      tube(rig.knees[at(side)], rig.size.leg * 1.06, rig.size.leg * 0.86, 0.075, paint(shade(base, 0.6)), 0, -0.36, 0);
    }
  },
  // Thigh plates, knee caps and greaves.
  "bottom-armored-legs": ({ trim, paint, base, lift, tube, box, mask, rig }) => {
    const plate = paint(lift(base, 0.2), { metalness: 0.45, roughness: 0.35 });
    const l = rig.size.leg;
    for (const side of SIDES) {
      tube(rig.hips[at(side)], l * 1.3, l * 1.2, 0.2, plate, 0, -0.2, 0);
      kneeCap(mask, rig.knees[at(side)], l, plate);
      tube(rig.knees[at(side)], l * 1.18, l * 1.08, 0.22, plate, 0, -0.22, 0);
      box(rig.knees[at(side)], l * 1.3, 0.016, 0.012, trim, 0, -0.31, l * 1.12);
    }
  },
  // Gold stitching and pale turned-up cuffs.
  "bottom-street-denim": ({ trim, paint, base, shade, box, tube, belt, rig }) => {
    belt(trim, 0.012);
    box(rig.body, 0.01, 0.08, 0.01, trim, 0, 0.845, rig.size.hip * 0.34);
    for (const side of SIDES) {
      box(rig.hips[at(side)], 0.008, 0.36, 0.008, trim, side * rig.size.leg * 1.12, -0.22, 0.01);
      box(rig.knees[at(side)], 0.008, 0.3, 0.008, trim, side * rig.size.leg, -0.18, 0.01);
      tube(rig.knees[at(side)], rig.size.leg * 1.1, rig.size.leg * 1.08, 0.07, paint(shade(base, 1.9)), 0, -0.34, 0);
    }
  },
  // Loose shorts over bare shins, with wide side stripes and drawstrings.
  "bottom-court-shorts": ({ mat, trim, box, tube, belt, rig }) => {
    const l = rig.size.leg;
    for (const shin of rig.shins) shin.material = rig.skin;
    for (const side of SIDES) {
      tube(rig.hips[at(side)], l * 1.25, l * 1.4, 0.34, mat, 0, -0.22, 0);
      box(rig.hips[at(side)], 0.014, 0.34, 0.045, trim, side * l * 1.34, -0.22, 0);
      box(rig.body, 0.01, 0.09, 0.008, trim, side * 0.022, 0.845, rig.size.hip * 0.35).rotation.z = side * 0.15;
    }
    belt(trim, 0.014);
  },
  // Big side pockets with dark flaps and drawn ankles.
  "bottom-trail-cargo": ({ mat, trim, box, tube, belt, rig }) => {
    const l = rig.size.leg * 1.12;
    for (const side of SIDES) {
      box(rig.hips[at(side)], 0.055, 0.17, 0.13, mat, side * l, -0.28, 0.01);
      box(rig.hips[at(side)], 0.064, 0.045, 0.14, trim, side * l, -0.19, 0.01);
      tube(rig.knees[at(side)], rig.size.leg * 1.08, rig.size.leg * 0.95, 0.07, trim, 0, -0.35, 0);
    }
    belt(trim, 0.045);
  },
  // Dark and tan patches scattered over both legs.
  "bottom-camo-fatigues": ({ trim, paint, ball, belt, rig }) => {
    const tan = paint("#a16207");
    const spots = [
      { part: "hips", y: -0.12, turn: -0.6, mat: trim },
      { part: "hips", y: -0.29, turn: 0.5, mat: tan },
      { part: "knees", y: -0.09, turn: 0.3, mat: trim },
      { part: "knees", y: -0.27, turn: -0.5, mat: trim },
    ] as const;
    for (const side of SIDES) {
      for (const spot of spots) {
        const r = spot.part === "hips" ? rig.size.leg * 1.12 : rig.size.leg;
        const turn = spot.turn * side;
        const patch = ball(rig[spot.part][at(side)], 0.042, spot.mat, Math.sin(turn) * r, spot.y, Math.cos(turn) * r);
        patch.scale.set(1, 1.3, 0.22);
        patch.rotation.y = turn;
      }
    }
    belt(trim);
  },
  // Fitted tights with lit pathways and nodes.
  "bottom-circuit-tights": ({ trim, box, ball, rig }) => {
    const l = rig.size.leg;
    for (const side of SIDES) {
      box(rig.hips[at(side)], 0.012, 0.3, 0.012, trim, side * l * 0.6, -0.2, l * 0.95);
      box(rig.knees[at(side)], 0.012, 0.28, 0.012, trim, side * l * 0.3, -0.21, l * 0.96);
      ball(rig.knees[at(side)], 0.02, trim, side * l * 0.45, -0.05, l * 0.9);
      ball(rig.knees[at(side)], 0.018, trim, side * l * 0.3, -0.35, l * 0.95);
    }
  },
  // Forged plates with glowing seams.
  "bottom-ember-greaves": ({ trim, paint, base, lift, tube, box, hoop, belt, mask, rig }) => {
    const plate = paint(lift(base, 0.12), { metalness: 0.45, roughness: 0.35 });
    const l = rig.size.leg;
    for (const side of SIDES) {
      tube(rig.hips[at(side)], l * 1.3, l * 1.18, 0.22, plate, 0, -0.22, 0);
      kneeCap(mask, rig.knees[at(side)], l, plate);
      tube(rig.knees[at(side)], l * 1.2, l * 1.08, 0.24, plate, 0, -0.23, 0);
      box(rig.knees[at(side)], 0.014, 0.22, 0.012, trim, 0, -0.23, l * 1.17);
      hoop(rig.knees[at(side)], l * 1.21, 0.008, trim, 0, -0.11, 0);
    }
    belt(trim, 0.016);
  },
};

/**
 * Shoes restyle the plain shoe the rig already has (it takes the item's colour) and add to it. The shoe box is
 * centred at (0, -0.46, 0.05) under each knee, and the floor is just below -0.5.
 */
function eachFoot(kit: Kit, build: (knee: THREE.Group, side: -1 | 1, width: number, foot: THREE.Mesh) => void) {
  for (const side of SIDES) build(kit.rig.knees[at(side)], side, kit.rig.size.leg * 2.3, kit.rig.feet[at(side)]);
}

/** A sole slab slightly wider than the shoe. */
function sole({ box }: Kit, knee: THREE.Group, width: number, mat: THREE.Material, thick = 0.028) {
  box(knee, width + 0.014, thick, 0.295, mat, 0, -0.502 + thick / 2, 0.05);
}

/** The ankle part of a high top or boot. */
function ankle({ tube, rig }: Kit, knee: THREE.Group, mat: THREE.Material, height: number) {
  tube(knee, rig.size.leg * 1.09, rig.size.leg * 1.14, height, mat, 0, -0.42 + height / 2, 0);
}

const shoes: Record<string, Builder> = {
  // Glowing sole, a swoosh and stars.
  "shoes-galaxy": (kit) => {
    const star = kit.paint("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.8 });
    eachFoot(kit, (knee, side, w) => {
      sole(kit, knee, w, kit.trim);
      for (const [y, z] of [[-0.45, 0.02], [-0.435, 0.1], [-0.462, 0.14]]) kit.ball(knee, 0.009, star, side * (w / 2), y, z);
      kit.box(knee, 0.008, 0.012, 0.19, kit.trim, side * (w / 2), -0.458, 0.06).rotation.x = -0.18;
    });
  },
  // Plain white high tops with a strap.
  "shoes-court-classic": (kit) => {
    const grey = kit.paint(kit.shade(kit.base, 0.55));
    eachFoot(kit, (knee, _side, w) => {
      sole(kit, knee, w, grey);
      ankle(kit, knee, kit.mat, 0.085);
      kit.box(knee, w + 0.01, 0.014, 0.035, grey, 0, -0.417, 0.09);
      kit.hoop(knee, kit.rig.size.leg * 1.11, 0.009, grey, 0, -0.338, 0);
    });
  },
  // Polished gold with white soles and speed lines.
  "shoes-gold-runners": (kit) => {
    const gold = kit.paint(kit.base, { metalness: 0.35, roughness: 0.3, emissive: kit.base, emissiveIntensity: 0.22 });
    const white = kit.paint("#f8fafc");
    eachFoot(kit, (knee, side, w, foot) => {
      foot.material = gold;
      sole(kit, knee, w, white);
      for (const y of [-0.437, -0.458]) kit.box(knee, 0.008, 0.008, 0.16, white, side * (w / 2 + 0.001), y, 0.05).rotation.x = -0.25;
      kit.box(knee, w * 0.55, 0.05, 0.025, gold, 0, -0.405, -0.085);
    });
  },
  // Low tops: white sole, toe cap and crossed laces.
  "shoes-canvas-lows": (kit) => {
    eachFoot(kit, (knee, _side, w) => {
      sole(kit, knee, w, kit.trim);
      kit.box(knee, w + 0.008, 0.045, 0.05, kit.trim, 0, -0.463, 0.175);
      for (const turn of [-0.6, 0.6]) kit.box(knee, 0.085, 0.008, 0.012, kit.trim, 0, -0.415, 0.11).rotation.y = turn;
    });
  },
  // Bare feet on a flat slide with one wide strap.
  "shoes-pool-slides": (kit) => {
    eachFoot(kit, (knee, _side, w, foot) => {
      foot.material = kit.rig.skin;
      foot.scale.set(0.82, 0.7, 0.88);
      sole(kit, knee, w, kit.mat, 0.03);
      kit.box(knee, w + 0.012, 0.045, 0.085, kit.mat, 0, -0.438, 0.09);
      kit.box(knee, w + 0.016, 0.01, 0.022, kit.trim, 0, -0.414, 0.09);
    });
  },
  // Laced boots with a dark chunky tread.
  "shoes-trail-boots": (kit) => {
    const tread = kit.paint("#1c1917", { roughness: 0.9 });
    eachFoot(kit, (knee, _side, w) => {
      sole(kit, knee, w, tread, 0.042);
      ankle(kit, knee, kit.mat, 0.13);
      kit.hoop(knee, kit.rig.size.leg * 1.1, 0.017, tread, 0, -0.29, 0);
      for (const y of [-0.385, -0.34]) kit.box(knee, 0.075, 0.012, 0.012, kit.trim, 0, y, kit.rig.size.leg * 1.14);
    });
  },
  // Tall black kicks with lime piping and a white sole.
  "shoes-neon-hightops": (kit) => {
    const white = kit.paint("#f8fafc");
    eachFoot(kit, (knee, side, w) => {
      sole(kit, knee, w, white);
      ankle(kit, knee, kit.mat, 0.11);
      kit.hoop(knee, kit.rig.size.leg * 1.11, 0.011, kit.trim, 0, -0.31, 0);
      kit.box(knee, 0.008, 0.012, 0.22, kit.trim, side * (w / 2 + 0.001), -0.452, 0.05).rotation.x = -0.12;
      kit.box(knee, w * 0.6, 0.012, 0.014, kit.trim, 0, -0.415, 0.13);
    });
  },
  // Pale runners riding on two rings of light.
  "shoes-hover-soles": (kit) => {
    const dark = kit.paint(kit.shade(kit.base, 0.3));
    eachFoot(kit, (knee, _side, w) => {
      sole(kit, knee, w, dark);
      kit.box(knee, w * 0.6, 0.012, 0.014, kit.trim, 0, -0.415, 0.12);
      kit.hoop(knee, w * 0.82, 0.01, kit.trim, 0, -0.478, 0.05).scale.y = 1.6;
      kit.hoop(knee, w * 0.6, 0.006, kit.trim, 0, -0.497, 0.05).scale.y = 1.6;
    });
  },
  // Heavy red boots with flames licking up the sides.
  "shoes-inferno-stompers": (kit) => {
    const tread = kit.paint("#1c1917", { roughness: 0.9 });
    const fire = kit.paint(kit.accent, { emissive: kit.accent, emissiveIntensity: 0.8 });
    eachFoot(kit, (knee, side, w) => {
      sole(kit, knee, w, tread, 0.05);
      ankle(kit, knee, kit.mat, 0.16);
      kit.hoop(knee, kit.rig.size.leg * 1.11, 0.014, fire, 0, -0.265, 0);
      for (const [z, h] of [[-0.02, 0.1], [0.07, 0.075], [0.15, 0.05]]) {
        kit.mesh(knee, new kit.T.ConeGeometry(0.025, h, 4), fire, side * (w / 2 + 0.006), -0.452 + h / 2, z).scale.x = 0.35;
      }
    });
  },
};

const heads: Record<string, Builder> = {
  // A band across the eyes with two lit slits, as on its store art (not a cap).
  "head-rogue-mask": ({ mat, trim, box, rig }) => {
    box(rig.head, 0.2, 0.06, 0.03, mat, 0, 0.02, 0.135);
    for (const side of SIDES) box(rig.head, 0.036, 0.014, 0.006, trim, side * 0.045, 0.02, 0.152);
  },
  // Knit dome, ribbed fold and a pom.
  "head-trail-beanie": ({ mat, trim, paint, base, shade, dome, tube, ball, box, rig }) => {
    dome(rig.head, 0.153, 1.25, mat, 0, 0.012, 0).scale.set(0.97, 1.12, 1.02);
    tube(rig.head, 0.149, 0.152, 0.05, paint(shade(base, 0.6)), 0, 0.074, 0).scale.set(0.99, 1, 1.04);
    ball(rig.head, 0.042, trim, 0, 0.2, 0);
    for (const turn of [-0.8, -0.4, 0, 0.4, 0.8]) {
      box(rig.head, 0.008, 0.044, 0.006, trim, Math.sin(turn) * 0.151, 0.074, Math.cos(turn) * 0.159).rotation.y = turn;
    }
  },
  // Flat-topped crown with a soft brim all round.
  "head-bucket-hat": ({ mat, trim, paint, base, shade, tube, hoop, rig }) => {
    tube(rig.head, 0.118, 0.152, 0.11, mat, 0, 0.125, 0, false).scale.z = 1.02;
    tube(rig.head, 0.15, 0.228, 0.05, paint(shade(base, 0.7)), 0, 0.056, 0);
    hoop(rig.head, 0.149, 0.01, trim, 0, 0.083, 0);
    hoop(rig.head, 0.226, 0.005, trim, 0, 0.032, 0);
  },
  // Open-topped band with a long peak and a lit strip.
  "head-neon-visor": ({ T, mat, trim, paint, base, shade, tube, mesh, hoop, rig }) => {
    tube(rig.head, 0.147, 0.147, 0.045, mat, 0, 0.078, 0).scale.z = 1.02;
    const peak = place(rig.head, new T.Group(), 0, 0.062, 0);
    peak.rotation.x = 0.12;
    mesh(peak, new T.CylinderGeometry(0.245, 0.245, 0.01, 28, 1, false, -0.85, 1.7), paint(shade(base, 0.6)));
    hoop(rig.head, 0.151, 0.01, trim, 0, 0.09, 0).scale.y = 1.02;
    hoop(peak, 0.245, 0.006, trim, 0, 0, 0, 1.7);
  },
  // Tall pointed hat with a gold band and little stars.
  "head-starweaver-hat": ({ T, mat, trim, paint, accent, mesh, tube, hoop, rig }) => {
    mesh(rig.head, new T.ConeGeometry(0.13, 0.3, 24), mat, 0, 0.25, 0);
    tube(rig.head, 0.23, 0.23, 0.014, trim, 0, 0.1, 0, false);
    hoop(rig.head, 0.121, 0.011, trim, 0, 0.122, 0);
    const outline = new T.Shape();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 ? 0.45 : 1;
      outline[i ? "lineTo" : "moveTo"](Math.sin((i * Math.PI) / 5) * r, Math.cos((i * Math.PI) / 5) * r);
    }
    const shape = new T.ShapeGeometry(outline);
    const lit = paint(accent, { emissive: accent, emissiveIntensity: 0.85 });
    // Turn round the hat, height, size.
    for (const [turn, y, size] of [[0, 0.19, 0.032], [0.95, 0.25, 0.018], [-0.85, 0.16, 0.016], [-0.3, 0.3, 0.012]]) {
      const r = (0.13 * (0.4 - y)) / 0.3 + 0.006;
      const star = mesh(rig.head, shape, lit, Math.sin(turn) * r, y, Math.cos(turn) * r);
      star.scale.setScalar(size);
      star.rotation.set(-Math.atan(0.13 / 0.3), turn, 0, "YXZ");
    }
  },
  // Closed helm: cheek guards, dark visor with lit eyes and a tall crest.
  "head-vanguard-helm": ({ T, mat, trim, paint, base, shade, accent, mesh, dome, front, box, hoop, rig }) => {
    dome(rig.head, 0.165, 1.45, mat, 0, 0.008, 0).scale.set(0.95, 1.08, 1);
    const guard = mesh(rig.head, new T.CylinderGeometry(0.157, 0.148, 0.16, 28, 1, true, 0.8, Math.PI * 2 - 1.6), mat, 0, -0.052, 0);
    guard.scale.x = 0.98;
    front(rig.head, 0.163, 0.062, 1.7, paint("#0b1220", { metalness: 0.4, roughness: 0.25 }), 0, 0.012, 0);
    const eye = paint(accent, { emissive: accent, emissiveIntensity: 0.9 });
    for (const side of SIDES) box(rig.head, 0.038, 0.012, 0.006, eye, side * 0.043, 0.014, 0.161).rotation.y = side * 0.27;
    hoop(rig.head, 0.163, 0.01, paint(shade(base, 0.55)), 0, 0.048, 0).scale.y = 1.01;
    const crest = mesh(rig.head, new T.TorusGeometry(0.19, 0.03, 8, 32, Math.PI * 0.68), trim, 0, 0.008, 0);
    crest.rotation.set(0, Math.PI / 2, Math.PI * 0.06);
    crest.scale.z = 0.45;
  },
  // Horns sweeping out and up, ridged, with smouldering tips.
  "head-drake-horns": ({ T, mat, accent, paint, rod, mesh, rig }) => {
    const ember = paint(accent, { emissive: accent, emissiveIntensity: 0.9 });
    for (const side of SIDES) {
      const root = [side * 0.085, 0.1, 0.02];
      const bend = [side * 0.19, 0.17, 0];
      const neck = [side * 0.205, 0.26, -0.005];
      rod(rig.head, root, bend, 0.038, 0.027, mat);
      mesh(rig.head, new T.SphereGeometry(0.027, 14, 10), mat, bend[0], bend[1], bend[2]);
      rod(rig.head, bend, neck, 0.027, 0.017, mat);
      rod(rig.head, neck, [side * 0.175, 0.34, -0.005], 0.017, 0.001, ember);
      const ridge = mesh(rig.head, new T.TorusGeometry(0.033, 0.006, 6, 18), ember, side * 0.135, 0.133, 0.01);
      ridge.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(side * 0.105, 0.07, -0.02).normalize());
    }
  },
  // A bright gold band sitting on the head, with five points and set gems.
  "head-crown": ({ T, base, paint, mesh, tube, ball, rig }) => {
    const gold = paint(base, { metalness: 0.45, roughness: 0.22, emissive: base, emissiveIntensity: 0.35 });
    tube(rig.head, 0.128, 0.114, 0.055, gold, 0, 0.128, 0);
    for (let i = 0; i < 5; i += 1) {
      const turn = (i / 5) * Math.PI * 2;
      const x = Math.sin(turn) * 0.122;
      const z = Math.cos(turn) * 0.122;
      mesh(rig.head, new T.ConeGeometry(0.028, 0.072, 4), gold, x, 0.19, z).rotation.y = turn;
      ball(rig.head, 0.01, gold, x, 0.229, z);
    }
    for (const [turn, color, size] of [[0, "#ef4444", 0.018], [-0.62, "#38bdf8", 0.012], [0.62, "#38bdf8", 0.012]] as const) {
      const gem = paint(color, { emissive: color, emissiveIntensity: 0.55, roughness: 0.15 });
      const stone = mesh(rig.head, new T.OctahedronGeometry(size), gem, Math.sin(turn) * 0.124, 0.128, Math.cos(turn) * 0.124);
      stone.rotation.y = turn;
      stone.scale.z = 0.55;
    }
  },
};

const faces: Record<string, Builder> = {
  // Wraparound blue glass in a dark frame, with a glint.
  "face-cyber-shades": ({ base, accent, paint, shade, front, box, rig }) => {
    const glass = paint(base, { transparent: true, opacity: 0.72, metalness: 0.35, roughness: 0.08, emissive: base, emissiveIntensity: 0.35 });
    const frame = paint(shade(base, 0.12), { metalness: 0.5, roughness: 0.3 });
    front(rig.head, 0.17, 0.048, 1.9, glass, 0, 0.022, 0);
    front(rig.head, 0.172, 0.011, 1.96, frame, 0, 0.05, 0);
    for (const side of SIDES) box(rig.head, 0.008, 0.012, 0.11, frame, side * 0.14, 0.042, 0.048).rotation.y = side * -0.04;
    const glint = paint("#ffffff", { emissive: accent === base ? "#bae6fd" : accent, emissiveIntensity: 0.9 });
    box(rig.head, 0.03, 0.006, 0.002, glint, -0.05, 0.032, 0.164).rotation.set(0, -0.3, 0.35);
  },
  // Two thin stripes on each cheek, not a bar over the eyes.
  "face-war-paint": ({ trim, box, rig }) => {
    for (const side of SIDES) {
      for (const row of [0, 1]) box(rig.head, 0.05, 0.01, 0.004, trim, side * 0.068, -0.012 - row * 0.022, 0.146).rotation.z = side * 0.18;
    }
  },
  // Thin gold circles with tinted lenses.
  "face-round-specs": ({ T, mat, base, accent, paint, mesh, box, rig }) => {
    const gold = paint(base, { metalness: 0.7, roughness: 0.3 });
    const glass = paint(accent, { transparent: true, opacity: 0.3, roughness: 0.15 });
    for (const side of SIDES) {
      mesh(rig.head, new T.TorusGeometry(0.036, 0.005, 8, 28), mat, side * 0.052, 0.015, 0.153);
      mesh(rig.head, new T.CircleGeometry(0.036, 24), glass, side * 0.052, 0.015, 0.153);
      box(rig.head, 0.006, 0.006, 0.155, gold, side * 0.113, 0.02, 0.082).rotation.y = side * -0.32;
    }
    box(rig.head, 0.034, 0.007, 0.006, mat, 0, 0.025, 0.155);
  },
  // Lower-face mask with two round filters and lit vents.
  "face-filter-mask": ({ T, mat, trim, paint, base, shade, mask, mesh, box, hoop, rig }) => {
    const dark = paint(shade(base, 0.35));
    // Peaked over the nose, narrowing to the chin.
    mask(rig.head, 0.15, 2.3, mat, -0.064, (u) => 0.042 - 0.016 * Math.min(1, Math.abs(u) * 2), (u) => -0.052 + 0.03 * u * u);
    for (const side of SIDES) {
      const turn = side * 0.42;
      const filter = place(rig.head, new T.Group(), Math.sin(turn) * 0.152, -0.07, Math.cos(turn) * 0.152);
      filter.rotation.y = turn;
      mesh(filter, new T.CylinderGeometry(0.033, 0.033, 0.02, 20), dark).rotation.x = Math.PI / 2;
      mesh(filter, new T.TorusGeometry(0.019, 0.005, 8, 20), trim, 0, 0, 0.012);
    }
    box(rig.head, 0.04, 0.008, 0.006, trim, 0, -0.04, 0.152);
    hoop(rig.head, 0.14, 0.007, dark, 0, -0.035, 0);
  },
  // One lens over the right eye with a live reticle.
  "face-scan-monocle": ({ T, mat, accent, paint, mesh, box, rig }) => {
    const lit = paint(accent, { emissive: accent, emissiveIntensity: 0.8 });
    mesh(rig.head, new T.TorusGeometry(0.042, 0.009, 8, 28), mat, 0.058, 0.015, 0.155);
    mesh(rig.head, new T.CircleGeometry(0.042, 24), paint(accent, { transparent: true, opacity: 0.28 }), 0.058, 0.015, 0.154);
    mesh(rig.head, new T.TorusGeometry(0.02, 0.0025, 6, 24), lit, 0.058, 0.015, 0.158);
    box(rig.head, 0.062, 0.004, 0.003, lit, 0.058, 0.015, 0.158);
    box(rig.head, 0.004, 0.062, 0.003, lit, 0.058, 0.015, 0.158);
    box(rig.head, 0.016, 0.02, 0.12, mat, 0.132, 0.03, 0.09).rotation.y = 0.3;
  },
  // Pale half mask with dark eyes and violet markings.
  "face-phantom-mask": ({ trim, paint, mask, ball, box, rig }) => {
    // Two pointed brows dipping in the middle, and a notch for the nose underneath.
    const pale = paint("#e7e5e4", { roughness: 0.35, emissive: "#e7e5e4", emissiveIntensity: 0.2 });
    mask(rig.head, 0.146, 2.2, pale, 0.022, (u) => 0.038 + 0.026 * Math.sin(Math.min(1, Math.abs(u) * 1.2) * Math.PI) ** 2, (u) => -0.046 + 0.034 * Math.max(0, 1 - Math.abs(u) * 4) + 0.052 * Math.abs(u) ** 3);
    const hole = paint("#0b1220");
    for (const side of SIDES) {
      const socket = ball(rig.head, 0.03, hole, side * 0.055, 0.015, 0.132);
      socket.scale.set(1.15, 0.7, 0.45);
      socket.rotation.z = side * 0.2;
      box(rig.head, 0.06, 0.008, 0.004, trim, side * 0.058, 0.052, 0.137).rotation.set(0, side * 0.42, side * 0.3);
      box(rig.head, 0.008, 0.032, 0.004, trim, side * 0.078, -0.012, 0.127).rotation.set(0, side * 0.58, side * -0.45);
    }
    box(rig.head, 0.008, 0.045, 0.004, trim, 0, 0.042, 0.148);
  },
};

const backs: Record<string, Builder> = {
  // Compact pack with side pockets, shoulder straps and LED piping.
  "back-neon-backpack": ({ T, mat, trim, paint, base, shade, box, mesh, badge, chest, rig }) => {
    const z = -chest(0, 1.25) - 0.062;
    const w = rig.size.torsoW * 0.66;
    box(rig.body, w, 0.36, 0.12, mat, 0, 1.23, z);
    mesh(rig.body, new T.CylinderGeometry(0.06, 0.06, w, 16), mat, 0, 1.41, z).rotation.z = Math.PI / 2;
    const pocket = paint(shade(base, 2));
    for (const side of SIDES) {
      box(rig.body, 0.05, 0.19, 0.095, pocket, side * (w / 2 + 0.022), 1.18, z);
      box(rig.body, 0.014, 0.15, 0.012, trim, side * (w / 2 + 0.05), 1.18, z);
      badge(0.038, 0.34, pocket, side * rig.size.torsoW * 0.29, 1.33, side * -0.12);
    }
    box(rig.body, w * 0.75, 0.018, 0.012, trim, 0, 1.33, z - 0.063);
    box(rig.body, w * 0.75, 0.018, 0.012, trim, 0, 1.11, z - 0.063);
  },
  // Curved energy wings, as drawn.
  "back-flux-wings": (kit) => {
    const skin = kit.paint(kit.base, { emissive: kit.base, emissiveIntensity: 0.45, transparent: true, opacity: 0.85 });
    const edge = kit.paint(kit.accent, { emissive: kit.accent, emissiveIntensity: 0.8 });
    wingPair(kit, [[76, 128, 28, 94, 6, 138, 34, 128, 46, 146, 20, 150, 12, 176, 48, 160, 74, 152]], true, skin, edge);
  },
  // Three sharp crystal shards a side and a core crystal.
  "back-prism-wings": (kit) => {
    const crystal = kit.paint(kit.base, { emissive: kit.base, emissiveIntensity: 0.25, metalness: 0.3, roughness: 0.2 });
    const edge = kit.paint(kit.accent, { emissive: kit.accent, emissiveIntensity: 0.6 });
    wingPair(kit, [[74, 140, 4, 82, 40, 132], [72, 150, 2, 142, 52, 166], [72, 166, 20, 200, 66, 182]], false, crystal, edge);
    kit.mesh(kit.rig.body, new kit.T.OctahedronGeometry(0.075), edge, 0, 1.25, -kit.chest(0, 1.25) - 0.05).scale.set(0.75, 1.5, 0.6);
  },
  // Board slung corner to corner, wheels out, bolt graphic.
  "back-skate-deck": ({ T, mat, trim, paint, base, shade, mesh, box, chest, rig }) => {
    const board = place(rig.body, new T.Group(), 0, 1.22, -chest(0, 1.22) - 0.035);
    board.rotation.z = -Math.PI / 4;
    mesh(board, new T.CapsuleGeometry(0.095, 0.62, 6, 20), mat).scale.z = 0.16;
    const metal = paint(shade(base, 0.35), { metalness: 0.6 });
    for (const y of [-0.24, 0.24]) {
      box(board, 0.17, 0.03, 0.03, metal, 0, y, -0.026);
      for (const side of SIDES) mesh(board, new T.CylinderGeometry(0.038, 0.038, 0.036, 16), trim, side * 0.1, y, -0.048).rotation.z = Math.PI / 2;
    }
    box(board, 0.035, 0.24, 0.008, trim, 0, 0, -0.02).rotation.z = 0.35;
  },
  // Long cape with a wave hem and two clasps.
  "back-tide-cape": ({ T, mat, trim, paint, base, shade, mesh, ball, chest, rig }) => {
    const half = rig.size.torsoW / 2;
    const cape = place(rig.body, new T.Group(), 0, 1.5, -chest(0, 1.45) - 0.03);
    cape.rotation.x = 0.13;
    const hem: [number, number][] = Array.from({ length: 17 }, (_, i) => [half * 1.7 - (i / 16) * half * 3.4, -1.06 - (i % 4 === 2 ? 0.07 : i % 2 ? 0.035 : 0)]);
    const shape = new T.Shape().moveTo(-half, 0).lineTo(half, 0);
    for (const [x, y] of hem) shape.lineTo(x, y);
    mesh(cape, new T.ShapeGeometry(shape), mat);
    const curve = new T.CatmullRomCurve3(hem.map(([x, y]) => new T.Vector3(x, y + 0.035, -0.004)));
    mesh(cape, new T.TubeGeometry(curve, 64, 0.012, 6), trim);
    const fold = paint(shade(base, 0.5));
    for (const side of SIDES) {
      mesh(cape, new T.PlaneGeometry(0.02, 0.9), fold, side * half * 0.75, -0.55, -0.004).rotation.z = side * 0.14;
      ball(rig.body, 0.026, trim, side * half * 0.8, 1.49, chest(half * 0.8, 1.49));
    }
  },
  // Twin boosters with nozzles and blue fire.
  "back-thruster-pack": ({ T, mat, trim, paint, base, shade, mesh, box, chest, rig }) => {
    const z = -chest(0, 1.27) - 0.075;
    const dark = paint(shade(base, 0.4), { metalness: 0.6 });
    const x = rig.size.torsoW * 0.36;
    box(rig.body, x * 1.4, 0.24, 0.07, dark, 0, 1.27, z + 0.035);
    for (const side of SIDES) {
      mesh(rig.body, new T.CapsuleGeometry(0.072, 0.24, 6, 18), mat, side * x, 1.29, z);
      mesh(rig.body, new T.CylinderGeometry(0.045, 0.066, 0.07, 18), dark, side * x, 1.08, z);
      mesh(rig.body, new T.ConeGeometry(0.048, 0.2, 16), trim, side * x, 0.945, z).rotation.z = Math.PI;
      mesh(rig.body, new T.TorusGeometry(0.073, 0.009, 8, 28), trim, side * x, 1.34, z).rotation.x = Math.PI / 2;
    }
  },
};

const accessories: Record<string, Builder> = {
  // A sweatband on each wrist.
  "acc-wristbands": ({ mat, trim, tube, hoop, rig }) => {
    for (const side of SIDES) {
      const elbow = rig.elbows[at(side)];
      tube(elbow, rig.size.arm * 1.14, rig.size.arm * 1.14, 0.065, mat, 0, -0.27, 0);
      hoop(elbow, rig.size.arm * 1.15, 0.007, trim, 0, -0.27, 0);
    }
  },
  // One watch on the left wrist, with a heartbeat on its screen.
  "acc-pulse-watch": ({ mat, trim, paint, tube, box, rig }) => {
    const wrist = rig.elbows[0];
    const face = rig.size.arm * 1.08;
    tube(wrist, rig.size.arm * 1.08, rig.size.arm * 1.08, 0.04, mat, 0, -0.27, 0);
    box(wrist, 0.075, 0.07, 0.024, mat, 0, -0.27, face);
    box(wrist, 0.06, 0.054, 0.004, paint("#04070c"), 0, -0.27, face + 0.013);
    for (const [w, x, y, tilt] of [[0.02, -0.018, -0.27, 0], [0.032, -0.002, -0.263, 1.15], [0.038, 0.009, -0.268, -1.2], [0.014, 0.024, -0.27, 0]]) {
      box(wrist, w, 0.005, 0.003, trim, x, y, face + 0.017).rotation.z = tilt;
    }
  },
  "acc-signal-scarf": ({ T, mat, mesh, box, rig }) => {
    mesh(rig.body, new T.TorusGeometry(0.085, 0.035, 10, 32), mat, 0, 1.56, 0).rotation.x = Math.PI / 2;
    box(rig.body, 0.07, 0.24, 0.02, mat, 0.04, 1.42, 0.15);
  },
  "acc-orbit-drone": ({ mat, trim, ball, rig }) => {
    ball(rig.body, 0.06, mat, 0.42, 1.68, 0.05);
    ball(rig.body, 0.022, trim, 0.42, 1.68, 0.11);
  },
};

/** Every catalog item with its own 3D shape here, by key. */
export const GEAR_3D: Record<string, Builder> = { ...tops, ...bottoms, ...shoes, ...heads, ...faces, ...backs, ...accessories };

/** Items with their own model in buildRig (avatar-3d.tsx), so this file leaves them alone. */
export const MODELLED_GEAR = new Set(["head-snapback", "acc-headset", "acc-chain"]);

/**
 * How each piece of headwear treats the hair. A number is the height (from the middle of the head) above which the
 * item covers it, so hair there is pressed down to the scalp; lower hair still shows. `null` means the item is open
 * and the hair stays as it is. Every HEAD item in the shop needs a line here.
 */
export const HAIR_UNDER_HAT: Record<string, number | null> = {
  "head-rogue-mask": null,
  "head-neon-visor": null,
  "head-drake-horns": null,
  "head-snapback": 0.09,
  "head-crown": 0.1,
  "head-trail-beanie": 0.05,
  "head-bucket-hat": 0.045,
  "head-starweaver-hat": 0.095,
  "head-vanguard-helm": -0.135,
};
/** For headwear with no line above, which shows as the plain stand-in cap. */
const PLAIN_HAT_LINE = 0.075;

/** Presses every bit of hair above `line` in to just over the scalp, so it cannot poke through a hat. */
function tuckHair(T: Lib, hair: THREE.Mesh[], line: number) {
  const point = new T.Vector3();
  for (const strand of hair) {
    strand.updateMatrix();
    const back = strand.matrix.clone().invert();
    const points = strand.geometry.attributes.position;
    for (let i = 0; i < points.count; i += 1) {
      point.fromBufferAttribute(points, i).applyMatrix4(strand.matrix);
      // The scalp is an oval just outside the skull (see the head in buildRig).
      const reach = Math.hypot(point.x / 0.131, point.y / 0.1535, point.z / 0.139);
      if (point.y <= line || reach <= 1) continue;
      point.divideScalar(reach).applyMatrix4(back);
      points.setXYZ(i, point.x, point.y, point.z);
    }
    strand.geometry.computeVertexNormals();
  }
}

/** A plain stand-in per slot, so an item added to the shop before it has a shape still shows up. */
function genericGear({ mat, trim, item, T, mesh, box, dome, hoop, rig }: Kit) {
  if (item.slot === "HEAD") {
    dome(rig.head, 0.155, 1.15, mat, 0, 0.01, 0);
    hoop(rig.head, 0.142, 0.012, trim, 0, 0.075, 0);
  } else if (item.slot === "FACE") {
    box(rig.head, 0.19, 0.04, 0.02, mat, 0, 0.02, 0.14);
  } else if (item.slot === "BACK") {
    box(rig.body, 0.28, 0.4, 0.1, mat, 0, 1.25, -0.2);
    box(rig.body, 0.2, 0.02, 0.11, trim, 0, 1.3, -0.2);
  } else if (item.slot === "ACCESSORY") {
    mesh(rig.body, new T.SphereGeometry(0.03, 12, 10), mat, 0, 1.38, 0.15);
  }
}

/** Adds every worn item's shape to the figure. Clothing has already taken the item's colour in buildRig. */
export function addGear(T: Lib, equipped: EquippedCosmetic[], rig: GearRig) {
  for (const item of equipped) {
    if (item.slot === "HEAD") {
      const line = item.key in HAIR_UNDER_HAT ? HAIR_UNDER_HAT[item.key] : PLAIN_HAT_LINE;
      if (line !== null) tuckHair(T, rig.hair, line);
    }
    if (MODELLED_GEAR.has(item.key) || item.slot === "EMOTE") continue;
    const kit = gearKit(T, rig, item);
    const mat = kit.paint(kit.base);
    const trim = kit.paint(kit.accent, { emissive: item.metadata?.accent ?? "#000000", emissiveIntensity: 0.3 });
    (GEAR_3D[item.key] ?? genericGear)({ ...kit, mat, trim });
  }
}
