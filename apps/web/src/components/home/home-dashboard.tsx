"use client";

import { Fragment, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, Hash, Heart, Link2, MessageCircle, Mic2, Radio, ShoppingBag, Users, Wifi, Zap, Check, SlidersHorizontal } from "lucide-react";
import { getApiErrorMessage, getHomeSummary, getSettings, updatePreferences, type HomeWidgetId } from "@/lib/api";
import { useAuthStore, useQueryScope } from "@/store/auth-store";
import { useWorkspaceStore } from "@/store/workspace-store";
import { plainText } from "@/lib/plain-text";
import { alpha, hues, hueFor, tileGradient, type Hue } from "@/lib/colors";
import { HomeCustomizer } from "./home-customizer";
import { JackpotWidget, LatestPostsWidget } from "./home-extra-widgets";
import { ShopWidget } from "@/components/shop/shop-hub";
import { columnOf, resolveLayout, type HomeLayoutItem } from "./home-layout";

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "VX"
  );
}

function compact(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatEventDate(iso: string) {
  return new Date(iso).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** The message as a one-line preview: formatting marks dropped, spoilers kept hidden. */
function previewText(content: string) {
  return plainText(content)
    .replace(/\|\|[\s\S]+?\|\|/g, "(spoiler)")
    .replace(/```([\s\S]*?)```/g, "$1")
    .replace(/(\*\*|__|~~)([\s\S]+?)\1/g, "$2")
    .replace(/`([^`\n]+)`/g, "$1");
}

const panel = "nf-page-card relative overflow-hidden rounded-2xl p-4";
const sectionTitle = "nf-heading flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.18em] text-white";

/** A card tinted with its own color: a soft glow in the corner and a colored top edge. */
function tint(hue: Hue) {
  return { "--tint": hue.base } as CSSProperties;
}

/** The small colored icon tile next to a card title. */
function TitleIcon({ hue, icon: Icon }: { hue: Hue; icon: typeof Users }) {
  return (
    <span className="nf-tile flex h-7 w-7 items-center justify-center rounded-lg" style={{ "--tile": hue.light } as CSSProperties}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

function Avatar({ src, name, size = 36 }: { src?: string | null; name: string; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" style={{ width: size, height: size, borderColor: alpha(hueFor(name).base, 0.6), "--ring": hueFor(name).base } as CSSProperties} className="nf-page-avatar shrink-0 rounded-full border-2 object-cover" />
  ) : (
    <span
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.32), background: tileGradient(hueFor(name)), "--ring": hueFor(name).base } as CSSProperties}
      className="nf-page-avatar flex shrink-0 items-center justify-center rounded-full font-bold text-slate-950"
    >
      {initials(name)}
    </span>
  );
}

export function HomeDashboard() {
  const { accessToken } = useAuthStore();
  const queryScope = useQueryScope();
  const selectedForgeId = useWorkspaceStore((state) => state.selectedForgeId);
  const [copied, setCopied] = useState(false);
  const { csrfToken } = useAuthStore();
  const queryClient = useQueryClient();

  // Saved layout comes with the settings the app shell already loads.
  const settingsQuery = useQuery({ queryKey: ["settings", queryScope], queryFn: () => getSettings(accessToken!), enabled: Boolean(accessToken) });
  const layout = resolveLayout(settingsQuery.data?.preferences.home);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<HomeLayoutItem[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const startEditing = () => {
    setDraft(layout);
    setSaveError(null);
    setEditing(true);
  };
  const saveLayout = useMutation({
    mutationFn: (widgets: HomeLayoutItem[]) => updatePreferences(accessToken!, csrfToken!, { home: { widgets } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
      setEditing(false);
    },
    onError: (error) => setSaveError(getApiErrorMessage(error)),
  });

  const summaryQuery = useQuery({
    queryKey: ["home-summary", selectedForgeId, queryScope],
    queryFn: () => getHomeSummary(accessToken!, selectedForgeId),
    enabled: Boolean(accessToken),
    refetchInterval: 45_000,
  });
  const data = summaryQuery.data;
  const forge = data?.forge ?? null;

  const copyInvite = async () => {
    if (!forge) return;
    const url = `${window.location.origin}/invite/${forge.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy your invite link", url);
    }
  };

  const stats = [
    { label: "Community Members", value: compact(data?.stats.members ?? 0), icon: Users, hue: hues.violet },
    { label: "Online Now", value: compact(data?.stats.online ?? 0), icon: Wifi, hue: hues.emerald },
    { label: "Active Channels", value: String(data?.stats.channels ?? 0), icon: Hash, hue: hues.sky },
    { label: "Upcoming Events", value: String(data?.stats.upcomingEvents ?? 0), icon: Calendar, hue: hues.orange },
  ];

  const quickActions = [
    { label: copied ? "Invite link copied" : "Invite Friends", icon: copied ? Check : Link2, onClick: copyInvite, hue: hues.pink },
    { label: "Join Voice Channel", icon: Mic2, href: selectedForgeId ? `/app/chat?forge=${selectedForgeId}&voice=1` : "/app/chat", hue: hues.emerald },
    { label: "View Events", icon: Calendar, href: "/app/events", hue: hues.orange },
    { label: "Shop Store", icon: ShoppingBag, href: "/app/store", hue: hues.violet },
  ];

  const widgetNodes: Record<HomeWidgetId, ReactNode> = {
    hero: (
        <section className="nf-page-hero relative overflow-hidden rounded-2xl border border-white/10 bg-[#0d1119]">
          {forge?.banner ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={forge.banner} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
          ) : (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,184,61,0.24),transparent_55%),radial-gradient(circle_at_8%_80%,rgba(167,139,250,0.32),transparent_45%),radial-gradient(circle_at_92%_70%,rgba(34,211,238,0.24),transparent_45%),radial-gradient(circle_at_60%_110%,rgba(244,114,182,0.22),transparent_50%),linear-gradient(160deg,#0f1420,#070a10_60%,#140a1a)]" />
              <Image src="/brand/nexusforge-logo-full.png" alt="" fill sizes="1200px" className="object-cover object-[50%_35%] opacity-[0.22] mix-blend-screen" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0d1119] via-[#0d1119]/40 to-transparent" />
            </>
          )}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(46,164,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(46,164,255,0.06)_1px,transparent_1px)] bg-[size:36px_36px] opacity-40" />
          <div className="nf-home-stage relative flex min-h-[220px] flex-col items-center justify-center px-6 py-10 text-center">
            <Image src="/brand/nexusforge-emblem-256.png" alt="" width={72} height={72} className="nf-page-emblem mb-3 h-[72px] w-[72px] rounded-2xl border border-amber-500/40 object-cover shadow-[0_0_30px_rgba(46,164,255,0.35)]" />
            <h1 className="nf-heading nf-title-gradient text-3xl font-black uppercase tracking-[0.2em] sm:text-4xl">Nexus Forge Gaming</h1>
            <p className="mt-2 bg-gradient-to-r from-amber-300 via-pink-300 to-violet-300 bg-clip-text text-[11px] font-semibold uppercase tracking-[0.32em] text-transparent">Built for gamers. Connected by community.</p>
            {forge ? (
              <span className="nf-page-glow mt-4 inline-flex items-center gap-2 rounded-full border bg-[#0d1119]/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-200" style={{ borderColor: alpha(hueFor(forge.id).base, 0.5) }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: hueFor(forge.id).base }} /> {forge.name}
              </span>
            ) : null}
          </div>
        </section>
    ),
    stats: (
        <section className="nf-page-stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className={`${panel} nf-card-hover nf-home-stat group flex items-center gap-3`} style={{ ...tint(stat.hue), "--page-accent": stat.hue.base } as CSSProperties}>
              <span className="nf-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ "--tile": stat.hue.light } as CSSProperties}>
                <stat.icon className="h-5 w-5" />
              </span>
              <span>
                <span className="nf-heading nf-num block text-xl font-bold text-white">{summaryQuery.isLoading ? "…" : stat.value}</span>
                <span className="block text-[11px] text-slate-400">{stat.label}</span>
              </span>
            </div>
          ))}
        </section>
    ),
    event: (
        <section className="nf-page-hero relative overflow-hidden rounded-2xl border border-emerald-400/20 bg-[#0d1119]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_50%,rgba(52,211,153,0.22),transparent_45%),radial-gradient(circle_at_10%_0%,rgba(167,139,250,0.2),transparent_45%)]" />
          <div className="relative grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <p className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.3em] ${data?.featuredEvent?.status === "LIVE" ? "bg-rose-500/20 text-rose-200" : "bg-emerald-500/15 text-emerald-200"}`}>
                {data?.featuredEvent ? (data.featuredEvent.status === "LIVE" ? "Live now" : "Featured event") : "Events"}
              </p>
              {data?.featuredEvent ? (
                <>
                  <h2 className="nf-heading mt-2 text-2xl font-bold uppercase tracking-wide text-white">{data.featuredEvent.title}</h2>
                  <p className="mt-2 max-w-lg text-sm text-slate-300">{data.featuredEvent.description || "Join the squad for the next community session."}</p>
                  <p className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-orange-300" /> {formatEventDate(data.featuredEvent.startsAt)}</span>
                    <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-violet-300" /> {data.featuredEvent._count.participants} going</span>
                    {data.featuredEvent.game ? <span className="inline-flex items-center gap-1.5"><Zap className="h-3.5 w-3.5 text-cyan-300" /> {data.featuredEvent.game}</span> : null}
                  </p>
                  <Link href="/app/events" className="nf-page-cta mt-4 inline-flex items-center rounded-lg bg-gradient-to-r from-emerald-300 via-teal-300 to-cyan-300 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-950 shadow-[0_0_18px_rgba(45,212,191,0.35)] transition hover:brightness-110">
                    View details
                  </Link>
                </>
              ) : (
                <>
                  <h2 className="nf-heading mt-2 text-2xl font-bold uppercase tracking-wide text-white">Community game night</h2>
                  <p className="mt-2 max-w-lg text-sm text-slate-300">No events are scheduled yet. Create the first one and it will be featured here for the whole forge.</p>
                  <Link href="/app/events" className="nf-page-cta mt-4 inline-flex items-center rounded-lg bg-gradient-to-r from-emerald-300 via-teal-300 to-cyan-300 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-950 shadow-[0_0_18px_rgba(45,212,191,0.35)] transition hover:brightness-110">
                    Schedule an event
                  </Link>
                </>
              )}
            </div>
            <div className="nf-home-frame hidden h-36 w-52 items-center justify-center rounded-2xl border border-emerald-400/30 bg-[radial-gradient(circle,rgba(52,211,153,0.3),rgba(167,139,250,0.15)_45%,transparent_72%)] md:flex">
              <Image src="/brand/nexusforge-emblem-256.png" alt="" width={96} height={96} className="nf-page-emblem h-24 w-24 rounded-2xl object-cover opacity-90" />
            </div>
          </div>
        </section>
    ),
    activity: (
          <div className={panel} style={tint(hues.sky)}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className={sectionTitle}><TitleIcon hue={hues.sky} icon={MessageCircle} /> Recent Activity</h3>
              <Link href={selectedForgeId ? `/app/chat?forge=${selectedForgeId}` : "/app/chat"} className="nf-page-link text-[11px] uppercase tracking-[0.16em] text-sky-300 hover:text-sky-200">Open chat</Link>
            </div>
            <ul className="space-y-3">
              {(data?.recentActivity ?? []).map((item) => (
                <li key={item.id} className="nf-page-wash flex gap-3">
                  <Avatar src={item.author?.avatar} name={item.author?.username ?? "?"} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-slate-400">
                      <span className="text-sm font-semibold" style={{ color: hueFor(item.author?.id).light }}>{item.author?.displayName || item.author?.username || "Unknown"}</span>
                      <span>{timeAgo(item.createdAt)}</span>
                    </p>
                    <p className="truncate text-sm text-slate-200">
                      {previewText(item.content)} <Link href={`/app/chat?forge=${selectedForgeId}&channel=${item.channel.id}`} className="text-sky-300">#{item.channel.name}</Link>
                    </p>
                    <p className="mt-1 flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3 text-rose-400" /> {item.reactions}</span>
                      <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3 text-sky-400" /> {item.replies}</span>
                    </p>
                  </div>
                </li>
              ))}
              {!data?.recentActivity?.length && !summaryQuery.isLoading ? <li className="text-sm text-slate-500">No messages yet. Say hello in a channel.</li> : null}
            </ul>
          </div>
    ),
    creators: (
          <div className={panel} style={tint(hues.fuchsia)}>
            <h3 className={`${sectionTitle} mb-3`}><TitleIcon hue={hues.fuchsia} icon={Users} /> Top Creators</h3>
            <ul className="space-y-2.5">
              {(data?.topCreators ?? []).map((creator, index) => (
                <li key={creator.id}>
                  <Link href={`/app/profile?user=${creator.id}`} className="nf-page-wash flex items-center gap-3 rounded-lg px-1 py-1">
                    <span className="w-4 text-[11px] font-black" style={{ color: [hues.amber.base, "#cbd5e1", hues.orange.base][index] ?? hues.fuchsia.light }}>{index + 1}</span>
                    <Avatar src={creator.avatar} name={creator.username} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">{creator.displayName || creator.username}</span>
                      {creator.live ? <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-rose-400">Live · {compact(creator.viewers)}</span> : null}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400"><Users className="h-3 w-3" /> {compact(creator.followers)}</span>
                  </Link>
                </li>
              ))}
              {!data?.topCreators?.length && !summaryQuery.isLoading ? <li className="text-sm text-slate-500">No creators yet.</li> : null}
            </ul>
          </div>
    ),
    live: (
        <div className={panel} style={tint(hues.rose)}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className={sectionTitle}><TitleIcon hue={hues.rose} icon={Radio} /> Live Now</h3>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-rose-400"><Radio className="h-3 w-3" /> {data?.liveNow.length ?? 0}</span>
          </div>
          {data?.liveNow.length ? (
            <ul className="space-y-3">
              {data.liveNow.map((live) => (
                <li key={live.id} className="nf-card-hover overflow-hidden rounded-xl border border-white/5 bg-[#11151e]">
                  <div className="relative h-24 bg-[radial-gradient(circle_at_30%_30%,rgba(251,111,132,0.35),transparent_60%),radial-gradient(circle_at_80%_70%,rgba(167,139,250,0.3),transparent_55%),linear-gradient(160deg,#141a26,#0b0e15)]">
                    <span className="absolute left-2 top-2 rounded bg-rose-500 px-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white">Live</span>
                    <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 text-[10px] text-white">{compact(live.liveViewerCount)} watching</span>
                  </div>
                  <div className="p-2.5">
                    <p className="truncate text-sm font-semibold text-white">{live.liveStreamTitle || `${live.username} is live`}</p>
                    <p className="truncate text-[11px] text-slate-400">{[live.liveGameCategory, live.livePlatform].filter(Boolean).join(" · ") || live.username}</p>
                    <Link href={`/app/live?watch=${live.id}`} className="mt-2 inline-block text-[11px] font-semibold uppercase tracking-[0.14em] text-rose-300 hover:text-rose-200">Watch</Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">Nobody is streaming right now. Go live from your profile to show up here.</p>
          )}
        </div>
    ),
    actions: (
        <div className={panel} style={tint(hues.emerald)}>
          <h3 className={`${sectionTitle} mb-3`}><TitleIcon hue={hues.emerald} icon={Zap} /> Quick Actions</h3>
          <div className="space-y-2">
            {quickActions.map((action) =>
              action.href ? (
                <Link key={action.label} href={action.href} className="nf-page-spine group flex items-center gap-3 rounded-lg border border-white/5 bg-[#11151e]/80 px-3 py-2 text-sm text-slate-200 hover:-translate-y-px hover:text-white" style={tint(action.hue)}>
                  <span className="nf-tile flex h-7 w-7 items-center justify-center rounded-md" style={{ "--tile": action.hue.light } as CSSProperties}><action.icon className="h-4 w-4" /></span> {action.label}
                </Link>
              ) : (
                <button key={action.label} type="button" onClick={action.onClick} className="nf-page-spine group flex w-full items-center gap-3 rounded-lg border border-white/5 bg-[#11151e]/80 px-3 py-2 text-left text-sm text-slate-200 hover:-translate-y-px hover:text-white" style={tint(action.hue)}>
                  <span className="nf-tile flex h-7 w-7 items-center justify-center rounded-md" style={{ "--tile": action.hue.light } as CSSProperties}><action.icon className="h-4 w-4" /></span> {action.label}
                </button>
              ),
            )}
          </div>
        </div>
    ),
    posts: <LatestPostsWidget />,
    jackpot: <JackpotWidget />,
    shop: (
      <div className={panel} style={tint(hues.orange)}>
        <h3 className={`${sectionTitle} mb-3`}><TitleIcon hue={hues.orange} icon={ShoppingBag} /> Shop</h3>
        <ShopWidget />
      </div>
    ),
  };

  const shown = (editing ? draft : layout).filter((item) => item.visible);
  const mainItems = shown.filter((item) => columnOf(item.id) === "main");
  const sideItems = shown.filter((item) => columnOf(item.id) === "side");

  // Recent activity and Top creators sit side by side when they're next to each other.
  const mainBlocks: ReactNode[] = [];
  for (let i = 0; i < mainItems.length; i += 1) {
    const id = mainItems[i].id;
    const next = mainItems[i + 1]?.id;
    const paired = (id === "activity" && next === "creators") || (id === "creators" && next === "activity");
    if (paired) {
      mainBlocks.push(
        <section key={`${id}-${next}`} className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          {widgetNodes[id]}
          {widgetNodes[next!]}
        </section>,
      );
      i += 1;
    } else {
      mainBlocks.push(<Fragment key={id}>{widgetNodes[id]}</Fragment>);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="col-span-full flex justify-end">
        {!editing ? (
          <button type="button" onClick={startEditing} className="nf-btn-ghost inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300 hover:border-amber-400/50 hover:text-white">
            <SlidersHorizontal className="h-3.5 w-3.5" /> Customize
          </button>
        ) : null}
      </div>
      {editing ? (
        <div className="col-span-full">
          <HomeCustomizer layout={draft} onChange={setDraft} onSave={() => saveLayout.mutate(draft)} onCancel={() => setEditing(false)} saving={saveLayout.isPending} error={saveError} />
        </div>
      ) : null}

      <div className="nf-page-stagger min-w-0 space-y-4">
        {mainBlocks}
        {mainItems.length === 0 ? <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">Every main widget is hidden. Use Customize to bring some back.</p> : null}
      </div>

      <aside className="nf-page-stagger space-y-4">
        {sideItems.map((item) => <Fragment key={item.id}>{widgetNodes[item.id]}</Fragment>)}
      </aside>

      {/* Brand strip from the design reference */}
      <footer className="relative col-span-full mt-1 flex flex-wrap items-center justify-between gap-3 overflow-hidden nf-page-card rounded-2xl px-4 py-2.5">
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-violet-500/70 via-amber-400/80 to-cyan-400/70" />
        <div className="flex items-center gap-3">
          <Image src="/brand/nexusforge-emblem-256.png" alt="" width={28} height={28} className="h-7 w-7 rounded-lg object-cover" />
          <span className="nf-heading text-[12px] font-bold uppercase tracking-[0.28em] text-amber-300">Nexus Forge Gaming</span>
          <span className="hidden text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-500 sm:inline">Built for gamers. Connected by community.</span>
        </div>
        <div className="flex items-center gap-5 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">
          <Link href="/app/events" className="text-emerald-300/80 hover:text-emerald-200">Play</Link>
          <Link href="/app/friends" className="text-sky-300/80 hover:text-sky-200">Connect</Link>
          <Link href="/app/avatar" className="text-fuchsia-300/80 hover:text-fuchsia-200">Create</Link>
          <Link href="/app/events?tab=live" className="text-rose-300/80 hover:text-rose-200">Dominate</Link>
        </div>
      </footer>
    </div>
  );
}
