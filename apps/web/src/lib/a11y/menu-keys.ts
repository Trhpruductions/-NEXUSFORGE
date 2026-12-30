/**
 * Keyboard rules for small popup menus and pickers (server switcher, status menu, thread list, emoji picker...).
 * Plain DOM so it can be unit tested; use-menu-focus.ts wires it to a component.
 */
import { nextTabTarget, tabbableElements } from "@/lib/dialog-focus";

const ITEM_SELECTOR = '[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="option"]';

/** The items arrow keys move between: elements with a menu item role, or else everything Tab can reach. */
export function menuItems(menu: HTMLElement): HTMLElement[] {
  const byRole = Array.from(menu.querySelectorAll<HTMLElement>(ITEM_SELECTOR)).filter(
    (element) => (element as HTMLButtonElement).disabled !== true && element.getAttribute("aria-disabled") !== "true",
  );
  return byRole.length ? byRole : tabbableElements(menu);
}

/** Where an arrow, Home or End key moves to from `current` (-1 = nothing focused yet), wrapping round; null for other keys. */
export function nextMenuIndex(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowDown":
      return current < 0 ? 0 : (current + 1) % count;
    case "ArrowUp":
      return current < 0 ? count - 1 : (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/** What to focus when a menu opens: the checked or current item if there is one, else the first item. */
export function initialMenuItem(menu: HTMLElement): HTMLElement | null {
  const items = menuItems(menu);
  return items.find((item) => item.getAttribute("aria-checked") === "true" || item.getAttribute("aria-current") === "true") ?? items[0] ?? null;
}

/** Has a box on screen. The shell draws its sidebar twice (docked and as a phone drawer); only one copy is visible. */
export function isShown(element: Element): boolean {
  return typeof element.getClientRects === "function" ? element.getClientRects().length > 0 : true;
}

/**
 * A menu opened without a button of its own (a right-click menu) remembers what had focus. When it goes away and
 * focus went with it (now on the page itself), or is still inside it, focus goes back there.
 */
export function returnFocusToOpener(menu: HTMLElement | null, opener: HTMLElement | null): void {
  if (!opener || !opener.isConnected) return;
  const doc = opener.ownerDocument;
  const active = doc.activeElement;
  if (!active || active === doc.body || menu?.contains(active)) opener.focus();
}

/** For a popup that is a dialog: where Tab goes to stay inside it, or null to leave the browser to it (also for plain menus). */
export function dialogTabTarget(popup: HTMLElement, active: Element | null, backwards: boolean): HTMLElement | null {
  if (popup.getAttribute("role") !== "dialog") return null;
  return nextTabTarget(popup, tabbableElements(popup), active, backwards);
}
