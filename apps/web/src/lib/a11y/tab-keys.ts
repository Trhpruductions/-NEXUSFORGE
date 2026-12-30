import { nextMenuIndex } from "@/lib/a11y/menu-keys";

/** Where Left, Right, Home or End moves to in a horizontal tab list, wrapping round; null for other keys. */
export function nextTabIndex(current: number, key: string, count: number): number | null {
  if (key === "ArrowLeft") return nextMenuIndex("ArrowUp", current, count);
  if (key === "ArrowRight") return nextMenuIndex("ArrowDown", current, count);
  if (key === "Home" || key === "End") return nextMenuIndex(key, current, count);
  return null;
}
