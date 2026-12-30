import { test } from "node:test";
import assert from "node:assert/strict";
import { dialogTabTarget, returnFocusToOpener } from "../src/lib/a11y/menu-keys";

/** A popup with two buttons, as much of the DOM as the Tab rule reads. */
function popup(role: string) {
  const button = () => ({ disabled: false, tagName: "BUTTON", getAttribute: () => null });
  const items = [button(), button()];
  const element = {
    getAttribute: (name: string) => (name === "role" ? role : null),
    querySelectorAll: () => items,
    contains: (other: unknown) => items.includes(other as (typeof items)[number]),
  };
  return { element: element as unknown as HTMLElement, first: items[0] as unknown as HTMLElement, last: items[1] as unknown as HTMLElement };
}

test("Tab wraps inside a popup that is a dialog", () => {
  const { element, first, last } = popup("dialog");
  assert.equal(dialogTabTarget(element, last, false), first);
  assert.equal(dialogTabTarget(element, first, true), last);
  assert.equal(dialogTabTarget(element, first, false), null);
});

test("Tab is left alone in a plain menu", () => {
  const { element, last } = popup("menu");
  assert.equal(dialogTabTarget(element, last, false), null);
});

/** A right-click menu and the server tile it was opened from, with focus on `active`. */
function contextMenu(active: "page" | "menu" | "elsewhere", connected = true) {
  let focused = 0;
  const body = {};
  const item = {};
  const doc = { body, activeElement: { page: body, menu: item, elsewhere: {} }[active] };
  const opener = { isConnected: connected, ownerDocument: doc, focus: () => (focused += 1) } as unknown as HTMLElement;
  const menu = { contains: (other: unknown) => other === item } as unknown as HTMLElement;
  returnFocusToOpener(menu, opener);
  return focused;
}

test("A closing right-click menu gives focus back to what opened it", () => {
  assert.equal(contextMenu("page"), 1);
  assert.equal(contextMenu("menu"), 1);
});

test("Focus someone already moved elsewhere, or a tile that is gone, is left alone", () => {
  assert.equal(contextMenu("elsewhere"), 0);
  assert.equal(contextMenu("page", false), 0);
});
