import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AvatarRenderer, defaultAvatarConfig } from "../src/components/avatar/avatar-renderer";
import { CosmeticArt } from "../src/components/wardrobe/cosmetic-art";
import type { CosmeticItem, CosmeticSlot } from "../src/lib/api";

/**
 * Every item sold in the shop needs its own picture on the card and on the avatar, so two items in one slot never
 * look like the same blank shape in different colours. The catalog is read as text to avoid loading the database.
 */

const catalog = readFileSync(new URL("../../server/src/lib/cosmetic-catalog.ts", import.meta.url), "utf8");
const items = [...catalog.matchAll(/key: "([^"]+)", name: "([^"]+)".*?slot: "([A-Z]+)".*?color: "(#[0-9a-f]{6})"/g)].map(
  ([, key, name, slot, color]) => ({ id: key, key, name, slot: slot as CosmeticSlot, color }),
);

/** The first 22 items predate this check; a few of them share a shape and differ by colour. */
const ORIGINAL_COUNT = 22;
const wearable = items.map((item, index) => ({ item, added: index >= ORIGINAL_COUNT })).filter(({ item }) => item.slot !== "EMOTE");

/** Markup with colours and generated ids removed, leaving only the shapes. */
const shapes = (markup: string) => markup.replace(/#[0-9a-f]{6}/gi, "").replace(/(art-|av)[\w-]+/g, "").replace(/aria-label="[^"]*"/g, "");

test("catalog keys are unique", () => {
  assert.equal(new Set(items.map((item) => item.key)).size, items.length);
  assert.equal(items.length, 66);
});

test("every added item has its own card art", () => {
  const seen = new Map<string, string>();
  for (const { item, added } of wearable) {
    const art = shapes(renderToStaticMarkup(createElement(CosmeticArt, { item: item as unknown as CosmeticItem })));
    if (added) assert.equal(seen.get(art), undefined, `${item.key} looks like ${seen.get(art)}`);
    seen.set(art, item.key);
  }
});

test("every added item draws its own shape on the avatar", () => {
  const bare = shapes(renderToStaticMarkup(createElement(AvatarRenderer, { config: defaultAvatarConfig })));
  const seen = new Map<string, string>([[bare, "nothing worn"]]);
  for (const { item, added } of wearable) {
    const worn = shapes(renderToStaticMarkup(createElement(AvatarRenderer, { config: defaultAvatarConfig, equipped: [item] })));
    if (added) assert.equal(seen.get(worn), undefined, `${item.key} looks like ${seen.get(worn)}`);
    seen.set(worn, item.key);
  }
});

test("clothing is built for each body type, without SVG filters", () => {
  for (const { item } of wearable.filter(({ item }) => ["TOP", "BOTTOM", "SHOES"].includes(item.slot))) {
    const [slim, broad] = (["slim", "broad"] as const).map((body) =>
      shapes(renderToStaticMarkup(createElement(AvatarRenderer, { config: { ...defaultAvatarConfig, body }, equipped: [item] }))),
    );
    assert.notEqual(slim, broad, `${item.key} ignores the body type`);
    // The store draws one avatar per card, so shading stays on gradients.
    assert.equal(slim.includes("<filter"), false, `${item.key} adds a filter`);
  }
});
