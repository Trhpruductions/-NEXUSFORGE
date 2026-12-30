/** Whether the big loadout avatar is drawn flat or in 3D. Remembered on this device; flat unless chosen. */

export type LoadoutView = "2d" | "3d";

const KEY = "nf-loadout-view";
const listeners = new Set<() => void>();
/** The choice for this visit, for browsers that refuse storage. */
let chosen: LoadoutView | null = null;

export function readLoadoutView(): LoadoutView {
  if (chosen) return chosen;
  try {
    return window.localStorage.getItem(KEY) === "3d" ? "3d" : "2d";
  } catch {
    return "2d";
  }
}

export function saveLoadoutView(view: LoadoutView) {
  chosen = view;
  try {
    window.localStorage.setItem(KEY, view);
  } catch {
    // Storage is blocked or full; the choice still holds until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeLoadoutView(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
