"use client";

import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { dialogTabTarget, initialMenuItem, isShown, menuItems, nextMenuIndex } from "@/lib/a11y/menu-keys";

export type UseMenuFocusOptions = {
  open: boolean;
  onClose: () => void;
  /** Up/Down/Home/End move between items (menus and lists). Leave off for grids such as the emoji picker. */
  arrows?: boolean;
};

/**
 * Keyboard support for a popup menu or picker opened from a button:
 *   - opening moves focus to the first (or the checked) item;
 *   - Escape closes it and puts focus back on the button;
 *   - closing it any other way while focus was inside also puts focus back on the button;
 *   - with `arrows`, Up/Down/Home/End move between the items;
 *   - a popup with role="dialog" also keeps Tab and Shift+Tab inside.
 *
 *   const menu = useMenuFocus({ open, onClose: () => setOpen(false), arrows: true });
 *   <div onKeyDown={menu.onKeyDown}>
 *     <button ref={menu.triggerRef} aria-haspopup="menu" aria-expanded={open} ...>
 *     {open ? <div ref={menu.menuRef} role="menu">...</div> : null}
 *   </div>
 *
 * Put onKeyDown on an element that holds both the button and the menu (or on each). It calls preventDefault on
 * Escape, so a dialog the menu sits in (lib/dialog-focus.ts) leaves that Escape alone instead of closing as well.
 * The refs accept several elements at once: the app shell renders its sidebar twice and only one copy is on screen.
 */
export function useMenuFocus<M extends HTMLElement = HTMLDivElement, T extends HTMLElement = HTMLButtonElement>({ open, onClose, arrows = false }: UseMenuFocusOptions) {
  const menus = useRef(new Set<M>());
  const triggers = useRef(new Set<T>());
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const menuRef = useCallback((element: M | null) => {
    if (!element) return;
    menus.current.add(element);
    return () => {
      menus.current.delete(element);
    };
  }, []);
  const triggerRef = useCallback((element: T | null) => {
    if (!element) return;
    triggers.current.add(element);
    return () => {
      triggers.current.delete(element);
    };
  }, []);

  const shownMenu = () => [...menus.current].find(isShown) ?? null;
  const focusTrigger = useCallback(() => {
    const trigger = [...triggers.current].find((element) => element.isConnected && isShown(element));
    trigger?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const menu = [...menus.current].find(isShown);
    if (menu) (initialMenuItem(menu) ?? menu).focus();
    return () => {
      // Closed (picked an item, clicked the button again, or Escape): if focus was in the menu, it is gone with it.
      const doc = menu?.ownerDocument ?? (typeof document === "undefined" ? null : document);
      const active = doc?.activeElement ?? null;
      if (!active || active === doc?.body || (menu && menu.contains(active))) focusTrigger();
    };
  }, [open, focusTrigger]);

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
      focusTrigger();
      return;
    }
    if (event.key === "Tab") {
      const popup = shownMenu();
      const target = popup && dialogTabTarget(popup, popup.ownerDocument.activeElement, event.shiftKey);
      if (target) {
        event.preventDefault();
        target.focus();
      }
      return;
    }
    if (!arrows) return;
    const menu = shownMenu();
    if (!menu) return;
    const items = menuItems(menu);
    const active = menu.ownerDocument.activeElement as HTMLElement | null;
    const next = nextMenuIndex(event.key, active ? items.indexOf(active) : -1, items.length);
    if (next === null) return;
    event.preventDefault();
    items[next].focus();
  };

  return { menuRef, triggerRef, onKeyDown };
}
