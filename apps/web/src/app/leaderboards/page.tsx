"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/auth-store";
import { getLeaderboard, LeaderboardEntry } from "@/lib/api";
import Link from "next/link";
import Image from "next/image";
import { ExperienceShell } from "@/components/layout/experience-shell";
import { badgesFromKeys, getProfileBadgesForUser, mergeBadges } from "@/lib/brand-badges";
import { ProfileBadgeStrip } from "@/components/profile/profile-badge-strip";
import { GuestAuthCallout } from "@/components/auth/guest-auth-callout";
import { leaderboardScore, type LeaderboardCategory } from "@/lib/leaderboard";

const categories: LeaderboardCategory[] = ["reputation", "streaks", "medals"];

// Gold, silver and bronze for the top three. ("amber" is this app's blue, so gold is "yellow".)
const rankChips = ["bg-yellow-400 text-slate-950", "bg-slate-300 text-slate-950", "bg-orange-400 text-slate-950"];
const otherRankChip = "border border-white/10 bg-white/[0.06] text-slate-300";

// Important, because .nexus-interactive-card sets its own border colour.
// #1, #2, #3: shown 2 · 1 · 3 side by side, with #1 taller.
const podiumPlaces = [
  { order: "sm:order-2", card: "!border-yellow-400/60 sm:py-7" },
  { order: "sm:order-1", card: "!border-slate-300/50" },
  { order: "sm:order-3", card: "!border-orange-400/50" },
];

// An outline, so it shows alongside the card's own border and shadow.
const ownCard = "outline outline-2 outline-amber-400";

const nameLinkClassName =
  "min-w-0 truncate font-semibold text-white after:absolute after:inset-0 after:rounded-[24px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-amber-300";

type PlayerProps = { entry: LeaderboardEntry; rank: number; category: LeaderboardCategory; isYou: boolean };

function badgesFor(entry: LeaderboardEntry) {
  return mergeBadges(
    getProfileBadgesForUser({
      premiumTier: (entry.premiumTier as "NONE" | "CORE" | "PLUS" | "ELITE" | "INFINITE" | undefined) ?? "NONE",
      appRole: undefined,
      isAdmin: false,
      corePlusBoostLevel: entry.corePlusBoostLevel,
    }),
    badgesFromKeys(entry.badges),
  );
}

function RankChip({ rank }: { rank: number }) {
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${rankChips[rank - 1] ?? otherRankChip}`}>
      {rank}
    </span>
  );
}

function Avatar({ entry, size, className }: { entry: LeaderboardEntry; size: number; className: string }) {
  return entry.avatar ? (
    <Image src={entry.avatar} alt="" width={size} height={size} className={`aspect-square shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#0d1119] font-bold text-slate-300 ${className}`}>
      {entry.username[0]?.toUpperCase()}
    </span>
  );
}

function YouPill() {
  return <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-950">You</span>;
}

/* In both layouts the name's link is stretched over the whole card; badge buttons can't sit inside a link. */

function PodiumCard({ entry, rank, category, isYou }: PlayerProps) {
  const score = leaderboardScore(entry, category);
  const place = podiumPlaces[rank - 1];
  return (
    <li id={`leaderboard-${entry.id}`} className={`min-w-0 ${place.order}`}>
      <div className={`nexus-interactive-card flex flex-col items-center gap-2 rounded-[24px] px-3 py-4 text-center ${place.card} ${isYou ? ownCard : ""}`}>
        <RankChip rank={rank} />
        <Avatar entry={entry} size={64} className="h-14 w-14 text-xl sm:h-16 sm:w-16" />
        <div className="flex max-w-full items-center justify-center gap-2">
          <Link href={`/profiles/${entry.id}`} className={`${nameLinkClassName} text-base`}>
            {entry.username}
          </Link>
          {isYou ? <YouPill /> : null}
        </div>
        {entry.clanTag ? <p className="max-w-full truncate text-xs text-amber-200">[{entry.clanTag}]</p> : null}
        <ProfileBadgeStrip badges={badgesFor(entry)} containerClassName="relative z-[1] justify-center" imageWidth={20} imageHeight={20} />
        <p className="mt-1">
          <span className="block text-3xl font-bold text-amber-200">{score.value}</span>
          <span className="block text-[10px] uppercase tracking-[0.12em] text-slate-400">{score.label}</span>
        </p>
      </div>
    </li>
  );
}

function LeaderboardRow({ entry, rank, category, isYou }: PlayerProps) {
  const score = leaderboardScore(entry, category);
  return (
    <li id={`leaderboard-${entry.id}`}>
      <div
        className={`nexus-interactive-card flex items-center gap-3 rounded-[24px] px-3 py-2 shadow-[0_14px_36px_rgba(15,23,42,0.06)] sm:gap-4 sm:px-4 ${isYou ? ownCard : ""}`}
      >
        <RankChip rank={rank} />
        <Avatar entry={entry} size={36} className="h-9 w-9 text-sm" />

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <Link href={`/profiles/${entry.id}`} className={`${nameLinkClassName} text-sm`}>
              {entry.username}
            </Link>
            {isYou ? <YouPill /> : null}
          </div>
          {entry.clanTag ? <p className="truncate text-xs text-amber-200">[{entry.clanTag}]</p> : null}
          <ProfileBadgeStrip badges={badgesFor(entry)} containerClassName="relative z-[1] mt-1" imageWidth={20} imageHeight={20} />
        </div>

        <div className="shrink-0 rounded-[18px] border border-white/10 bg-[#0d1119] px-3 py-1.5 text-right">
          <span className="block text-lg font-bold text-amber-200">{score.value}</span>
          <span className="block text-[10px] uppercase tracking-[0.12em] text-slate-400">{score.label}</span>
        </div>
      </div>
    </li>
  );
}

function scrollToPlayer(id: string) {
  const row = document.getElementById(`leaderboard-${id}`);
  if (!row) return;
  const reduceMotion =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
  row.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  row.querySelector("a")?.focus({ preventScroll: true });
}

export default function LeaderboardsPage() {
  const { user: currentUser, accessToken } = useAuthStore();
  const isSignedIn = Boolean(currentUser && accessToken);
  const loginRedirect = `/login?redirect=/leaderboards`;

  const [activeTab, setActiveTab] = useState<LeaderboardCategory>("reputation");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!isSignedIn) {
      setLeaderboard([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const loadLeaderboard = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const data = await getLeaderboard(accessToken!, activeTab, 100, 0);
        if (!cancelled) setLeaderboard(data.leaderboard);
      } catch (err) {
        console.error("Failed to load leaderboard:", err);
        if (!cancelled) {
          setLeaderboard([]);
          setLoadError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadLeaderboard();
    return () => {
      cancelled = true;
    };
  }, [activeTab, accessToken, isSignedIn]);

  const podium = leaderboard.length >= 3 ? leaderboard.slice(0, 3) : [];
  const rest = leaderboard.slice(podium.length);
  const yourRank = leaderboard.findIndex((entry) => entry.id === currentUser?.id) + 1;

  return (
    <ExperienceShell
      eyebrow="Rankings"
      title="Leaderboards"
      subtitle="The top players by reputation, streaks and medals."
      metrics={[
        { label: "Category", value: isSignedIn ? activeTab.toUpperCase() : "Locked", tone: "amber" },
        { label: "Players", value: isSignedIn && !loading && !loadError ? `${leaderboard.length}` : "—", tone: "amber" },
        { label: "Showing", value: isSignedIn ? (loading ? "Loading" : loadError ? "Unavailable" : "Top 100") : "Locked", tone: "amber" },
      ]}
      actions={
        isSignedIn
          ? [
              { label: "Search users", href: "/search", tone: "ghost" },
              { label: "Open app", href: "/app", tone: "primary" },
            ]
          : [
              { label: "Sign in", href: loginRedirect, tone: "ghost" },
              { label: "Create account", href: "/register?redirect=/leaderboards", tone: "primary" },
            ]
      }
      maxWidthClassName="max-w-4xl"
    >
      {!isSignedIn ? (
        <GuestAuthCallout
          title="Leaderboards are available after signing in."
          description="Sign in to browse reputation rankings, streaks, and league medals."
          loginHref={loginRedirect}
          registerHref="/register?redirect=/leaderboards"
        />
      ) : (
        <>
          <div role="group" aria-label="Leaderboard category" className="mb-4 flex gap-1 rounded-[22px] border border-white/10 bg-[#0d1119] p-1">
            {categories.map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveTab(tab)}
                  className={`min-h-11 flex-1 rounded-[18px] py-2.5 text-xs font-semibold capitalize transition ${
                    active ? "bg-amber-400 text-slate-950 shadow-[0_10px_24px_rgba(30,139,255,0.25)]" : "text-slate-300 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div role="status" className="rounded-[28px] border border-white/10 bg-[#0d1119] p-6 text-center text-sm text-slate-300">
              Loading leaderboard...
            </div>
          ) : loadError ? (
            <div role="alert" className="rounded-[28px] border border-rose-400/30 bg-rose-500/10 p-6 text-center text-sm text-rose-200">
              Couldn&apos;t load these rankings right now. Pick a category to try again.
            </div>
          ) : !leaderboard.length ? (
            <div className="rounded-[28px] border border-white/10 bg-[#0d1119] p-8 text-center">
              <p className="text-sm font-semibold text-white">No players are ranked in this category yet.</p>
              <p className="mt-1 text-sm text-slate-400">Check back later, or try another category.</p>
            </div>
          ) : (
            <>
              {yourRank > 0 ? (
                <p className="mb-3 text-center text-sm text-slate-300">
                  You&apos;re #{yourRank.toLocaleString()}.{" "}
                  <button
                    type="button"
                    onClick={() => scrollToPlayer(leaderboard[yourRank - 1].id)}
                    className="font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
                  >
                    Show my place
                  </button>
                </p>
              ) : null}

              {podium.length ? (
                <ol aria-label="Top three" className="mb-4 grid gap-3 sm:grid-cols-3 sm:items-end">
                  {podium.map((entry, index) => (
                    <PodiumCard key={entry.id} entry={entry} rank={index + 1} category={activeTab} isYou={entry.id === currentUser?.id} />
                  ))}
                </ol>
              ) : null}

              {rest.length ? (
                <ol start={podium.length + 1} className="space-y-2">
                  {rest.map((entry, index) => (
                    <LeaderboardRow key={entry.id} entry={entry} rank={podium.length + index + 1} category={activeTab} isYou={entry.id === currentUser?.id} />
                  ))}
                </ol>
              ) : null}
            </>
          )}
        </>
      )}
    </ExperienceShell>
  );
}
