import { cn } from "@/lib/utils";

export type PresenceStatus = "ONLINE" | "IDLE" | "DND" | "OFFLINE" | "INVISIBLE";

export const presenceLabel: Record<PresenceStatus, string> = {
  ONLINE: "Online",
  IDLE: "Idle",
  DND: "Do not disturb",
  OFFLINE: "Offline",
  INVISIBLE: "Invisible",
};

const fill: Record<PresenceStatus, string> = {
  ONLINE: "bg-emerald-400",
  IDLE: "bg-yellow-300",
  DND: "bg-rose-400",
  // Offline and invisible are a hollow ring, in a grey bright enough to see (3:1) on the dark panels.
  OFFLINE: "bg-slate-400",
  INVISIBLE: "bg-slate-400",
};

/**
 * A presence dot that doesn't rely on colour alone: online is a full dot, idle a crescent, do not disturb a dot with a
 * bar through it, offline a hollow ring (like Discord). The cut-outs are painted in `cutout`, which should match the
 * background behind the dot. Decorative: say the status in text next to it (presenceLabel) for screen readers.
 */
export function StatusDot({ status, className, cutout = "bg-[#0b0e17]" }: { status: PresenceStatus | string | null | undefined; className?: string; cutout?: string }) {
  const key: PresenceStatus = status && status in fill ? (status as PresenceStatus) : "OFFLINE";
  // cn() doesn't resolve Tailwind conflicts, so "relative" here would beat a caller's "absolute" (the dot meant to
  // sit on an avatar's corner then dropped below it). Only add it when the caller didn't position the dot.
  const positioned = /(^|\s)(absolute|fixed|sticky)(\s|$)/.test(className ?? "");
  return (
    <span aria-hidden="true" className={cn(!positioned && "relative", "inline-block shrink-0 overflow-hidden rounded-full", fill[key], className)}>
      {key === "IDLE" ? <span className={cn("absolute -left-[15%] -top-[15%] h-[65%] w-[65%] rounded-full", cutout)} /> : null}
      {key === "DND" ? <span className={cn("absolute left-1/2 top-1/2 h-[28%] w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full", cutout)} /> : null}
      {key === "OFFLINE" || key === "INVISIBLE" ? <span className={cn("absolute inset-[28%] rounded-full", cutout)} /> : null}
    </span>
  );
}
