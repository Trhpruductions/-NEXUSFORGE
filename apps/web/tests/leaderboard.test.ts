import assert from "node:assert/strict";
import { test } from "node:test";
import type { LeaderboardEntry } from "../src/lib/api";
import { leaderboardScore } from "../src/lib/leaderboard";

const entry: LeaderboardEntry = { id: "a", username: "a", premium: false, createdAt: "", reputation: 12500, corePlusBoostLevel: 3, corePlusStreakDays: 40, medalCount: 7 };

test("each category shows its own number and caption", () => {
  assert.deepEqual(leaderboardScore(entry, "reputation"), { value: (12500).toLocaleString(), label: "Rep" });
  assert.deepEqual(leaderboardScore(entry, "streaks"), { value: "3", label: "Boost · 40d" });
  assert.deepEqual(leaderboardScore(entry, "medals"), { value: "7", label: "Medals" });
});

test("missing numbers count as zero", () => {
  const bare: LeaderboardEntry = { id: "b", username: "b", premium: false, createdAt: "" };
  assert.deepEqual(leaderboardScore(bare, "reputation"), { value: "0", label: "Rep" });
  assert.deepEqual(leaderboardScore(bare, "streaks"), { value: "0", label: "Boost · 0d" });
  assert.deepEqual(leaderboardScore(bare, "medals"), { value: "0", label: "Medals" });
});
