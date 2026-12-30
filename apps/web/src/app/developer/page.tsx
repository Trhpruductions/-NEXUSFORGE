"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthStore, useQueryScope } from "@/store/auth-store";
import { copyToClipboard, type CopyStatus } from "@/lib/clipboard";
import { listBotCatalog, listDeveloperOAuthClients, listMyBots, createBotApp, listPublicDeveloperBots, listPublicDeveloperUpdates } from "@/lib/api";
import { ExperienceShell } from "@/components/layout/experience-shell";
import { GuestAuthCallout } from "@/components/auth/guest-auth-callout";
import { DeveloperIntro } from "@/components/developer/developer-intro";
import { DeveloperQuickstart } from "@/components/developer/developer-quickstart";
import { DeveloperUpdates, PublicBots } from "@/components/developer/developer-public-sections";

export default function DeveloperPortalPage() {
  const { user, accessToken, csrfToken } = useAuthStore();
  const queryScope = useQueryScope();
  const isSignedIn = Boolean(user && accessToken && csrfToken);
  const queryClient = useQueryClient();

  const [botName, setBotName] = useState("");
  const [botDescription, setBotDescription] = useState("");
  const [botCopyStatuses, setBotCopyStatuses] = useState<Record<string, CopyStatus>>({});

  // Public: anyone can read the updates and public bots, with or without an account.
  const updatesQuery = useQuery({
    queryKey: ["public-developer-updates"],
    queryFn: () => listPublicDeveloperUpdates(),
    staleTime: 60_000,
  });
  const publicBotsQuery = useQuery({
    queryKey: ["public-developer-bots"],
    queryFn: () => listPublicDeveloperBots(),
    enabled: !isSignedIn,
    staleTime: 30_000,
  });

  const myBotsQuery = useQuery({
    queryKey: ["developer-my-bots", queryScope],
    queryFn: () => listMyBots(accessToken!),
    enabled: isSignedIn,
    staleTime: 30_000,
  });

  const oauthClientsQuery = useQuery({
    queryKey: ["developer-oauth-clients", queryScope],
    queryFn: () => listDeveloperOAuthClients(accessToken!),
    enabled: isSignedIn,
    staleTime: 30_000,
  });

  const catalogQuery = useQuery({
    queryKey: ["developer-bot-catalog", queryScope],
    queryFn: () => listBotCatalog(accessToken!, undefined),
    enabled: isSignedIn,
    staleTime: 30_000,
  });

  const createBotMutation = useMutation({
    mutationFn: async () =>
      createBotApp(accessToken!, csrfToken!, {
        name: botName,
        description: botDescription,
      }),
    onSuccess: async () => {
      setBotName("");
      setBotDescription("");
      await queryClient.invalidateQueries({ queryKey: ["developer-my-bots", queryScope] });
      await queryClient.invalidateQueries({ queryKey: ["developer-bot-catalog", queryScope] });
    },
  });

  const totalApps = myBotsQuery.data?.bots.length ?? 0;
  const totalOAuthClients = oauthClientsQuery.data?.clients.length ?? 0;
  const totalListings = catalogQuery.data?.bots.length ?? 0;
  const loading = myBotsQuery.isLoading || catalogQuery.isLoading || oauthClientsQuery.isLoading;

  const copyInviteCode = async (inviteCode: string, botId: string) => {
    try {
      await copyToClipboard(inviteCode);
      setBotCopyStatuses((previous) => ({ ...previous, [botId]: "copied" }));
      window.setTimeout(() => setBotCopyStatuses((previous) => ({ ...previous, [botId]: "idle" })), 2000);
    } catch {
      setBotCopyStatuses((previous) => ({ ...previous, [botId]: "failed" }));
      window.setTimeout(() => setBotCopyStatuses((previous) => ({ ...previous, [botId]: "idle" })), 2000);
    }
  };

  return (
    <ExperienceShell
      eyebrow="Developer Portal"
      title="Build and manage your Nexus Forge Gaming integrations"
      subtitle="Create bots, register apps that use “Sign in with Nexus Forge”, and set up webhooks."
      metrics={
        isSignedIn
          ? [
              { label: "Your Applications", value: totalApps.toString(), tone: "amber" },
              { label: "OAuth clients", value: totalOAuthClients.toString(), tone: "emerald" },
              { label: "Marketplace listings", value: totalListings.toString(), tone: "emerald" },
            ]
          : []
      }
      actions={
        isSignedIn
          ? [
              { label: "Create new bot", href: "/developer/applications", tone: "primary" },
              { label: "Marketplace", href: "/developer/bots", tone: "ghost" },
              { label: "Settings", href: "/developer/settings", tone: "ghost" },
              { label: "Webhooks", href: "/developer/webhooks", tone: "ghost" },
            ]
          : [
              { label: "Sign in", href: "/login?redirect=/developer", tone: "ghost" },
              { label: "Create account", href: "/register?redirect=/developer", tone: "primary" },
            ]
      }
      maxWidthClassName="max-w-5xl"
    >
      <DeveloperIntro />
      {!isSignedIn ? (
        <>
          <DeveloperQuickstart />
          <PublicBots data={publicBotsQuery.data} loading={publicBotsQuery.isLoading} failed={publicBotsQuery.isError} />
          <DeveloperUpdates data={updatesQuery.data} loading={updatesQuery.isLoading} failed={updatesQuery.isError} />
          <GuestAuthCallout
            title="Sign in to build with Nexus Forge Gaming."
            description="Create bots, set up slash commands, register apps for Sign in with Nexus Forge, and manage webhooks. Reading the updates and public bots needs no account."
            loginHref="/login?redirect=/developer"
            registerHref="/register?redirect=/developer"
          />
        </>
      ) : (
        <>
        <div className="mb-8 grid gap-6 lg:grid-cols-[1.25fr_0.9fr]">
          <section className="rounded-[28px] border border-white/10 bg-[#11151e] p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
            <p className="text-[10px] uppercase tracking-[0.28em] text-amber-300">Developer hub</p>
            <h2 className="mt-4 text-2xl font-semibold text-white">Launch your integrations</h2>
            <p className="mt-3 text-sm leading-7 text-slate-400">
              Build bots, automate workflows, and keep your integrations secure with centralized controls for every developer asset.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                {
                  label: "Create bot",
                  description: "Start a bot integration and generate your first invite code.",
                  href: "/developer/applications",
                },
                {
                  label: "Manage credentials",
                  description: "Rotate secrets, revoke credentials, and keep your auth flows secure.",
                  href: "/developer/settings",
                },
                {
                  label: "Authorize integrations",
                  description: "Build and test OAuth flows with client credentials and auth code exchange.",
                  href: "/developer/oauth",
                },
                {
                  label: "Marketplace preview",
                  description: "See public Discord bot listings and discover publishing options.",
                  href: "/developer/bots",
                },
              ].map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="rounded-[24px] border border-white/10 bg-[#0d1119] p-5 shadow-[0_12px_30px_rgba(15,23,42,0.06)] transition hover:border-amber-300 hover:bg-amber-400"
                >
                    <p className="text-sm font-semibold text-white">{item.label}</p>
                    <p className="mt-2 text-sm text-slate-400">{item.description}</p>
                </Link>
              ))}
            </div>

              <div className="mt-10 rounded-[28px] border border-white/10 bg-[#11151e] p-5 shadow-[0_18px_45px_rgba(15,23,42,0.07)]">
              <div className="flex flex-col gap-3">
                <div>
                    <p className="text-[10px] uppercase tracking-[0.28em] text-amber-300">Create a new bot</p>
                    <h3 className="mt-2 text-xl font-semibold text-white">Start a bot integration</h3>
                </div>

                <div className="grid gap-4">
                    <label className="grid gap-2 text-sm text-slate-400">
                    Bot name
                    <input
                      value={botName}
                      onChange={(event) => setBotName(event.target.value)}
                      placeholder="e.g. Nexus Forge Gaming Helper"
                        className="w-full rounded-[20px] border border-white/10 bg-[#0d1119] px-4 py-3 text-sm text-white outline-none transition focus:border-amber-300"
                    />
                  </label>

                    <label className="grid gap-2 text-sm text-slate-400">
                    Description
                    <textarea
                      value={botDescription}
                      onChange={(event) => setBotDescription(event.target.value)}
                      placeholder="A short summary of your bot's purpose"
                      rows={3}
                        className="w-full rounded-[20px] border border-white/10 bg-[#0d1119] px-4 py-3 text-sm text-white outline-none transition focus:border-amber-300"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={!botName.trim() || createBotMutation.isPending}
                    onClick={() => void createBotMutation.mutateAsync()}
                    className="inline-flex items-center justify-center rounded-full bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {createBotMutation.isPending ? "Creating..." : "Create bot"}
                  </button>

                  {createBotMutation.isError ? (
                    <p className="text-sm text-rose-300">Failed to create bot. Try again.</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-10 rounded-[28px] border border-white/10 bg-[#11151e] p-6 shadow-[0_18px_45px_rgba(15,23,42,0.07)]">
              <p className="text-[10px] uppercase tracking-[0.28em] text-amber-300">Your applications</p>
              <div className="mt-4 space-y-3">
                {loading ? (
                  <p className="text-sm text-slate-400">Loading your developer assets...</p>
                ) : myBotsQuery.data?.bots.length ? (
                  myBotsQuery.data.bots.map((bot) => (
                    <div key={bot.id} className="rounded-[24px] border border-white/10 bg-[#0d1119] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-white">{bot.name}</p>
                          <p className="mt-1 text-xs text-slate-400">{bot.description ?? "No description provided"}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void copyInviteCode(bot.inviteCode, bot.id)}
                            className="inline-flex h-9 items-center justify-center rounded-full border border-white/10 bg-amber-400 px-3 text-xs font-semibold text-slate-950 transition hover:bg-[#0d1119]"
                          >
                            {botCopyStatuses[bot.id] === "copied"
                              ? "Copied"
                              : botCopyStatuses[bot.id] === "failed"
                              ? "Copy failed"
                              : "Copy code"}
                          </button>
                          <span className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-[11px] uppercase tracking-[0.24em] text-amber-200">
                            {bot.isPublic ? "Public" : "Private"}
                          </span>
                        </div>
                      </div>
                      <p className="mt-3 text-xs text-slate-500">Invite code: {bot.inviteCode}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-400">You don&apos;t have any bot apps yet. Create one above to get started.</p>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-[28px] border border-white/10 bg-[#11151e] p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
            <p className="text-[10px] uppercase tracking-[0.28em] text-amber-300">Marketplace preview</p>
            <h2 className="mt-4 text-2xl font-semibold text-white">Public bots</h2>
            <p className="mt-3 text-sm leading-7 text-slate-400">Browse public bot apps and discover how other developers publish their work.</p>

            <div className="mt-6 space-y-3">
              {loading ? (
                <p className="text-sm text-slate-400">Loading public bots...</p>
              ) : catalogQuery.data?.bots.length ? (
                catalogQuery.data.bots.slice(0, 5).map((bot) => (
                  <div key={bot.id} className="rounded-[24px] border border-white/10 bg-[#0d1119] p-4 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">{bot.name}</p>
                        <p className="mt-1 text-slate-400">{bot.description ?? "No description available"}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyInviteCode(bot.inviteCode, bot.id)}
                        className="inline-flex h-9 items-center justify-center rounded-full border border-white/10 bg-amber-400 px-3 text-xs font-semibold text-slate-950 transition hover:bg-[#0d1119]"
                      >
                        {botCopyStatuses[bot.id] === "copied"
                          ? "Copied"
                          : botCopyStatuses[bot.id] === "failed"
                          ? "Copy failed"
                          : "Copy code"}
                      </button>
                    </div>
                    <p className="mt-3 text-xs text-slate-500">Invite code: {bot.inviteCode}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-400">No public bots yet. Create one above and make it public.</p>
              )}
            </div>

            <div className="mt-8 rounded-[24px] border border-white/10 bg-[#0d1119] p-5">
              <p className="text-sm text-white">Developer resources</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-400">
                <li>• Bots with preset commands that server owners can install.</li>
                <li>• &quot;Sign in with Nexus Forge&quot; (OAuth) for your own apps and sites.</li>
                <li>• Webhooks that tell your server when your bots are created, changed, deleted or added to a server.</li>
              </ul>
            </div>
          </section>
        </div>
        <DeveloperQuickstart />
        <DeveloperUpdates data={updatesQuery.data} loading={updatesQuery.isLoading} failed={updatesQuery.isError} />
        </>
      )}
    </ExperienceShell>
  );
}

