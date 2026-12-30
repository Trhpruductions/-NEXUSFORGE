import type { LeaderboardEntry } from "@/lib/api";

export type LeaderboardCategory = "reputation" | "streaks" | "medals";

/** The number and caption a player is ranked by in a category. */
export function leaderboardScore(entry: LeaderboardEntry, category: LeaderboardCategory): { value: string; label: string } {
  if (category === "streaks") {
    return { value: (entry.corePlusBoostLevel ?? 0).toLocaleString(), label: `Boost · ${(entry.corePlusStreakDays ?? 0).toLocaleString()}d` };
  }
  if (category === "medals") return { value: (entry.medalCount ?? 0).toLocaleString(), label: "Medals" };
  return { value: (entry.reputation ?? 0).toLocaleString(), label: "Rep" };
}
