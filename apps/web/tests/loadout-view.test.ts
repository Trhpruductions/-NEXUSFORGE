import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultAvatarConfig } from "../src/components/avatar/avatar-renderer";
import { createPreviewStore } from "../src/components/wardrobe/browse";
import { LoadoutStage } from "../src/components/wardrobe/loadout-stage";
import { readLoadoutView, saveLoadoutView, subscribeLoadoutView } from "../src/components/wardrobe/loadout-view";

/** The 2D / 3D choice on the shop's big avatar. The 3D picture itself needs a browser. */

test("the big avatar starts flat, with a labelled two-button toggle", () => {
  const markup = renderToStaticMarkup(createElement(LoadoutStage, { config: defaultAvatarConfig, gear: [], items: [], preview: createPreviewStore() }));
  assert.match(markup, /aria-label="Avatar view"/);
  assert.match(markup, /aria-pressed="true"[^>]*>2D</);
  assert.match(markup, /aria-pressed="false"[^>]*>3D</);
  assert.match(markup, /<svg/);
});

test("the view is flat unless 3D was chosen, is remembered, and survives blocked storage", () => {
  const stored = new Map<string, string>();
  const storage = { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value) };
  const globals = globalThis as { window?: unknown };
  const before = globals.window;
  try {
    globals.window = { localStorage: storage };
    assert.equal(readLoadoutView(), "2d");
    stored.set("nf-loadout-view", "3d");
    assert.equal(readLoadoutView(), "3d");

    let told = 0;
    const stop = subscribeLoadoutView(() => (told += 1));
    saveLoadoutView("2d");
    assert.equal(stored.get("nf-loadout-view"), "2d");
    assert.equal(told, 1);
    stop();

    globals.window = {
      get localStorage(): never {
        throw new Error("blocked");
      },
    };
    saveLoadoutView("3d");
    assert.equal(readLoadoutView(), "3d");
  } finally {
    globals.window = before;
  }
});
