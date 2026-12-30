import test from "node:test";
import assert from "node:assert/strict";
import { browseItems, createPreviewStore, withPreview } from "../src/components/wardrobe/browse";

const items = [
  { id: "a", priceCoins: 300, rarity: "RARE" as const },
  { id: "b", priceCoins: 100, rarity: "COMMON" as const },
  { id: "c", priceCoins: 300, rarity: "MYTHIC" as const },
];
const ids = (list: Array<{ id: string }>) => list.map((item) => item.id).join("");

test("sorts and filters without touching the original list", () => {
  assert.equal(ids(browseItems(items, "all", "featured")), "abc");
  assert.equal(ids(browseItems(items, "all", "price-asc")), "bac");
  assert.equal(ids(browseItems(items, "all", "price-desc")), "acb");
  assert.equal(ids(browseItems(items, "all", "rarity")), "cab");
  assert.equal(ids(browseItems(items, "MYTHIC", "featured")), "c");
  assert.equal(ids(items), "abc");
});

test("try-on swaps only its own slot and ignores emotes", () => {
  const gear = [{ slot: "HEAD" as const, key: "old-hat", name: "Old" }, { slot: "TOP" as const, key: "shirt", name: "Shirt" }];
  const next = withPreview(gear, { slot: "HEAD", key: "new-hat", name: "New" });
  assert.deepEqual(next.map((entry) => entry.key), ["shirt", "new-hat"]);
  assert.equal(withPreview(gear, { slot: "EMOTE", key: "wave", name: "Wave" }), gear);
  assert.equal(withPreview(gear, undefined), gear);
});

test("a hovered item wins over the pinned one, and clear drops both", () => {
  const store = createPreviewStore();
  store.toggle("a");
  store.hover("b");
  assert.equal(store.current(), "b");
  store.leave("b");
  assert.equal(store.current(), "a");
  store.toggle("a");
  assert.equal(store.current(), null);
  store.toggle("a");
  store.clear();
  assert.equal(store.current(), null);
});
