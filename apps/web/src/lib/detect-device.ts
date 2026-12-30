export type DeviceKind = "windows" | "mac" | "phone" | "xbox" | "other";

export type DeviceHints = { userAgent: string; platform: string; maxTouchPoints: number };

/** Which kind of device the download page should suggest an option for. Tablets count as "phone". */
export function detectDevice({ userAgent, platform, maxTouchPoints }: DeviceHints): DeviceKind {
  // First: the Xbox browser also says it is Windows.
  if (/Xbox/i.test(userAgent)) return "xbox";
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)) return "phone";
  if (/Mac/i.test(platform) || /Macintosh/i.test(userAgent)) {
    // iPadOS says it is a Mac, but Macs have no touch screen.
    return maxTouchPoints > 1 ? "phone" : "mac";
  }
  if (/Win/i.test(platform) || /Windows/i.test(userAgent)) return "windows";
  return "other";
}
