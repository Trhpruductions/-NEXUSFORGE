import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { buildRig } from "../src/components/avatar/avatar-3d";
import { defaultAvatarConfig } from "../src/components/avatar/avatar-renderer";
import { GEAR_3D, HAIR_UNDER_HAT, MODELLED_GEAR } from "../src/components/avatar/gear-3d";
import type { EquippedCosmetic } from "../src/components/avatar/cosmetic-layers";

/**
 * Every wearable item in the shop needs its own 3D shape, not the plain stand-in for its slot. The figure is built
 * without drawing it, so no browser is needed. The catalog is read as text to avoid loading the database.
 */

const catalog = readFileSync(new URL("../../server/src/lib/cosmetic-catalog.ts", import.meta.url), "utf8");
const wearable = catalog
  .split("\n")
  .map((line) => {
    const found = line.match(/key: "([^"]+)", name: "([^"]+)".*?slot: "([A-Z]+)".*?color: "(#[0-9a-f]{6})"/);
    if (!found) return null;
    const [, key, name, slot, color] = found;
    const accent = line.match(/accent: "(#[0-9a-f]{6})"/)?.[1];
    return { key, name, slot, color, metadata: accent ? { accent } : null } as EquippedCosmetic;
  })
  .filter((item): item is EquippedCosmetic => item !== null && item.slot !== "EMOTE");

const BODIES = ["slim", "athletic", "broad"] as const;

/** The shape of a built figure with colours ignored: every mesh's geometry, size and place. */
function outline(body: (typeof BODIES)[number], equipped: EquippedCosmetic[]) {
  const rig = buildRig(THREE, { ...defaultAvatarConfig, outfit: "base", body }, equipped);
  rig.group.updateMatrixWorld(true);
  const parts: string[] = [];
  const skin = new THREE.Color(defaultAvatarConfig.skin).getHex();
  rig.group.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
    const numbers = [...box.min.toArray(), ...box.max.toArray()];
    assert.ok(numbers.every(Number.isFinite), "every part has a real size and place");
    // Swapping a sleeve or shin to skin is part of a shape too (tank tops, shorts).
    const bare = (mesh.material as THREE.MeshStandardMaterial).color.getHex() === skin;
    parts.push(`${mesh.geometry.type}${bare ? " skin" : ""} ${numbers.map((n) => n.toFixed(3)).join(" ")}`);
  });
  return parts;
}

test("every wearable catalog item has its own 3D shape", () => {
  assert.equal(wearable.length, 57);
  const missing = wearable.filter(({ key }) => !GEAR_3D[key] && !MODELLED_GEAR.has(key)).map(({ key }) => key);
  assert.deepEqual(missing, [], "add a builder to gear-3d.ts, or these show the plain stand-in");
});

test("no 3D shape is left over for an item the shop does not sell", () => {
  const sold = new Set(wearable.map(({ key }) => key));
  assert.deepEqual([...Object.keys(GEAR_3D), ...MODELLED_GEAR].filter((key) => !sold.has(key)), []);
});

test("every piece of headwear says what happens to the hair", () => {
  const hats = wearable.filter(({ slot }) => slot === "HEAD").map(({ key }) => key);
  assert.deepEqual(Object.keys(HAIR_UNDER_HAT).sort(), hats.sort(), "add the new hat to HAIR_UNDER_HAT in gear-3d.ts");
});

test("no hair pokes out above a hat, and open headwear leaves it alone", () => {
  const styles = ["buzz", "fade", "spiky", "curls", "long", "bun", "mohawk"] as const;
  for (const hair of styles) {
    // The hair meshes are the ones a bald figure does not have.
    const hairPoints = (equipped: EquippedCosmetic[]) => {
      const config = { ...defaultAvatarConfig, outfit: "base" as const, hair, hairLength: 100, hairColor: "#123456" };
      const rig = buildRig(THREE, config, equipped);
      const colour = new THREE.Color("#123456").getHex();
      const points: THREE.Vector3[] = [];
      for (const child of rig.head.children as THREE.Mesh[]) {
        if (!child.isMesh || (child.material as THREE.MeshStandardMaterial).color.getHex() !== colour) continue;
        child.updateMatrix();
        const position = child.geometry.attributes.position;
        for (let i = 0; i < position.count; i += 1) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(child.matrix));
      }
      return points;
    };
    const free = hairPoints([]);
    assert.ok(free.length > 0, `${hair} has hair`);
    for (const item of wearable.filter(({ slot }) => slot === "HEAD")) {
      const line = HAIR_UNDER_HAT[item.key];
      const worn = hairPoints([item]);
      if (line === null) assert.deepEqual(worn, free, `${item.key} is open, so ${hair} hair is unchanged`);
      else for (const p of worn) assert.ok(p.y <= line + 1e-6 || Math.hypot(p.x / 0.131, p.y / 0.1535, p.z / 0.139) <= 1 + 1e-4, `${hair} hair shows through ${item.key}`);
    }
  }
});

test("each item changes the figure in its own way, on every body type", () => {
  for (const body of BODIES) {
    const bare = outline(body, []);
    const seen = new Map<string, string>([[bare.join("|"), "nothing worn"]]);
    for (const item of wearable) {
      const worn = outline(body, [item]);
      const shape = worn.join("|");
      assert.equal(seen.get(shape), undefined, `${item.key} on ${body} looks like ${seen.get(shape)}`);
      seen.set(shape, item.key);
      const added = worn.length - bare.length;
      assert.ok(added <= 16, `${item.key} adds ${added} meshes; keep items light`);
    }
  }
});
