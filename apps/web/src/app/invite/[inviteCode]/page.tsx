"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Crown, Link2Off, LogIn, MessagesSquare, Monitor, RefreshCcw, Sparkles, UserPlus, Users } from "lucide-react";
import { getApiErrorMessage, getPublicForgeInvite, joinForge } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { ExperienceShell } from "@/components/layout/experience-shell";

const NEW_HERE = [
  { icon: MessagesSquare, text: "Text channels, voice and video for your group, all in one place." },
  { icon: Users, text: "Free to use, with more included than other apps give away." },
  { icon: Monitor, text: "Works in your browser, or get the Windows app." },
];

function memberLabel(count: number) {
  return `${count.toLocaleString()} ${count === 1 ? "member" : "members"}`;
}

function sinceLabel(createdAt: string) {
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime()) ? null : `Since ${date.toLocaleDateString(undefined, { month: "long", year: "numeric" })}`;
}

export default function InvitePage() {
  const params = useParams<{ inviteCode: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const inviteCode = typeof params?.inviteCode === "string" ? params.inviteCode.toLowerCase() : "";
  const { accessToken, csrfToken, user, hydrated } = useAuthStore();

  const inviteQuery = useQuery({
    queryKey: ["public-forge-invite", inviteCode],
    queryFn: () => getPublicForgeInvite(inviteCode),
    enabled: Boolean(inviteCode),
    retry: false,
  });

  const invite = inviteQuery.data?.forge ?? null;
  const expired = Boolean(inviteQuery.data?.expired);
  const loading = Boolean(inviteCode) && inviteQuery.isPending;
  // Couldn't reach the server (offline, timeout): not the same as a bad link, so offer a retry.
  const loadFailed = inviteQuery.isError;
  const unavailable = !loading && !loadFailed && !invite;
  const signedIn = hydrated && Boolean(accessToken && csrfToken && user);

  const joinMutation = useMutation({
    mutationFn: () => joinForge(accessToken!, csrfToken!, inviteCode),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["forges"] });
      router.push(`/app/chat?forge=${encodeURIComponent(data.forgeId)}`);
    },
  });

  const redirectParam = encodeURIComponent(`/invite/${inviteCode}`);
  const joinError = joinMutation.isError ? getApiErrorMessage(joinMutation.error) : null;

  const title = invite
    ? `Join ${invite.name}`
    : expired
      ? "This invite has run out"
      : unavailable
        ? "This invite link doesn't work"
        : "You've been invited";
  const subtitle = invite
    ? "You've been invited to a server on Nexus Forge Gaming."
    : expired
      ? "It reached its use limit, passed its end date or was switched off by the server."
      : unavailable
        ? "It may have been typed wrong, or the server may have changed its link."
        : "Opening the invite…";

  return (
    <ExperienceShell eyebrow="Server invite" title={title} subtitle={subtitle} maxWidthClassName="max-w-5xl" siteLook>
      <div className={unavailable || loadFailed ? "mx-auto grid max-w-2xl gap-5" : "grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"}>
        <section aria-labelledby="invite-server-heading" aria-busy={loading} className="nfs-card overflow-hidden">
          {loading ? (
            <div className="animate-pulse" role="status">
              <span className="sr-only">Loading the invite…</span>
              <div className="h-32 bg-white/[0.04]" />
              <div className="p-6">
                <div className="-mt-16 h-20 w-20 rounded-2xl border-4 border-[#0c111b] bg-white/[0.08]" />
                <div className="mt-4 h-6 w-1/2 rounded bg-white/[0.08]" />
                <div className="mt-3 h-4 w-3/4 rounded bg-white/[0.05]" />
                <div className="mt-6 flex gap-3">
                  <div className="h-8 w-28 rounded-full bg-white/[0.05]" />
                  <div className="h-8 w-32 rounded-full bg-white/[0.05]" />
                </div>
              </div>
              <h2 id="invite-server-heading" className="sr-only">Server</h2>
            </div>
          ) : invite ? (
            <>
              {invite.banner ? (
                <Image src={invite.banner} alt="" width={1200} height={352} unoptimized className="h-32 w-full object-cover sm:h-40" />
              ) : (
                <div aria-hidden="true" className="h-32 bg-[radial-gradient(circle_at_20%_20%,rgba(46,164,255,0.35),transparent_55%),radial-gradient(circle_at_85%_80%,rgba(167,139,250,0.25),transparent_50%),linear-gradient(135deg,#0f1a2e,#0a0e17)] sm:h-40" />
              )}
              <div className="p-6">
                {invite.icon ? (
                  <Image
                    src={invite.icon}
                    alt=""
                    width={80}
                    height={80}
                    unoptimized
                    className="-mt-16 aspect-square h-20 w-20 rounded-2xl border-4 border-[#0c111b] object-cover shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="-mt-16 flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-[#0c111b] bg-[linear-gradient(135deg,#2ea4ff,#0b6fe0)] text-2xl font-bold text-white shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
                  >
                    {invite.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <h2 id="invite-server-heading" className="nf-heading mt-4 break-words text-2xl font-bold text-white">{invite.name}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-300">
                  {invite.description?.trim() || "This server hasn't added a description yet."}
                </p>
                <ul className="mt-5 flex flex-wrap gap-2 text-sm text-slate-200">
                  <li className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                    <Users className="h-4 w-4 text-amber-300" aria-hidden="true" /> {memberLabel(invite.memberCount)}
                  </li>
                  <li className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                    <Crown className="h-4 w-4 text-yellow-300" aria-hidden="true" /> Run by {invite.owner.username}
                  </li>
                  {sinceLabel(invite.createdAt) ? (
                    <li className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                      <CalendarDays className="h-4 w-4 text-slate-400" aria-hidden="true" /> {sinceLabel(invite.createdAt)}
                    </li>
                  ) : null}
                </ul>
              </div>
            </>
          ) : loadFailed ? (
            <div className="p-6" role="alert">
              <span className="nfs-tile"><RefreshCcw className="h-5 w-5" aria-hidden="true" /></span>
              <h2 id="invite-server-heading" className="mt-4 text-lg font-semibold text-white">We couldn&apos;t open this invite</h2>
              <p className="mt-2 text-sm text-slate-400">Nexus Forge Gaming didn&apos;t answer in time. Check your connection and try again.</p>
              <button type="button" onClick={() => inviteQuery.refetch()} className="nf-btn-primary mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
                <RefreshCcw className="h-4 w-4" aria-hidden="true" /> Try again
              </button>
            </div>
          ) : (
            <div className="p-6">
              <span className="nfs-tile [--hue:#f472b6]!"><Link2Off className="h-5 w-5" aria-hidden="true" /></span>
              <h2 id="invite-server-heading" className="mt-4 text-lg font-semibold text-white">
                {expired ? "Ask for a fresh invite" : "Check the link"}
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                {expired
                  ? "Ask whoever sent it for a new invite link. Invites can be set to work only a few times or for a limited time."
                  : "Make sure the whole link was copied. If it still doesn't work, ask whoever sent it for a new one."}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href="/" className="nf-btn-ghost inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-slate-200">Home page</Link>
                <Link href="/app" className="nf-btn-ghost inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-slate-200">Open the app</Link>
              </div>
            </div>
          )}
        </section>

        {unavailable || loadFailed ? null : (
          <aside aria-labelledby="invite-join-heading" className="nfs-card flex flex-col p-6">
            <h2 id="invite-join-heading" className="nf-heading text-sm font-bold uppercase tracking-[0.18em] text-white">
              {signedIn ? "Ready to join" : "Join the server"}
            </h2>
            {!hydrated || loading ? (
              <div className="mt-4 animate-pulse space-y-3" aria-hidden="true">
                <div className="h-4 w-3/4 rounded bg-white/[0.06]" />
                <div className="h-11 rounded-lg bg-white/[0.08]" />
                <div className="h-11 rounded-lg bg-white/[0.05]" />
              </div>
            ) : signedIn ? (
              <>
                <p className="mt-3 text-sm text-slate-400">
                  Signed in as <span className="font-semibold text-slate-200">{user!.username}</span>. You&apos;ll go straight into the server once you join.
                </p>
                <button
                  type="button"
                  onClick={() => joinMutation.mutate()}
                  disabled={joinMutation.isPending || joinMutation.isSuccess || !invite}
                  className="nf-btn-primary mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {joinMutation.isPending || joinMutation.isSuccess ? "Joining…" : invite ? `Join ${invite.name}` : "Join"}
                  {joinMutation.isPending || joinMutation.isSuccess ? null : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>
                {joinError ? (
                  <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{joinError}</p>
                ) : null}
                <p className="mt-4 text-xs text-slate-500">Already in this server? Joining again just opens it.</p>
              </>
            ) : (
              <>
                <p className="mt-3 text-sm text-slate-400">You need a free account to join. It only takes a minute, and you&apos;ll come straight back here.</p>
                <Link
                  href={`/register?redirect=${redirectParam}`}
                  className="nf-btn-primary mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" /> Create a free account
                </Link>
                <Link
                  href={`/login?redirect=${redirectParam}`}
                  className="nf-btn-ghost mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-slate-200"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" /> I already have an account
                </Link>
                <p className="mt-4 text-xs text-slate-500">For ages 18+. Nexus Forge Gaming is in open beta.</p>
              </>
            )}
          </aside>
        )}
      </div>

      {hydrated && !signedIn && invite ? (
        <section aria-labelledby="invite-new-heading" className="mt-5">
          <h2 id="invite-new-heading" className="nfs-section-title nf-heading text-sm font-bold uppercase tracking-[0.18em] text-white">
            <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" /> New to Nexus Forge Gaming?
          </h2>
          <ul className="nfs-cycle mt-4 grid gap-4 sm:grid-cols-3">
            {NEW_HERE.map((item) => (
              <li key={item.text} className="nfs-card flex items-start gap-3 p-5">
                <span className="nfs-tile shrink-0"><item.icon className="h-5 w-5" aria-hidden="true" /></span>
                <p className="text-sm text-slate-300">{item.text}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <Link href="/features" className="nfs-cardlink">See everything it can do</Link>
          </p>
        </section>
      ) : null}
    </ExperienceShell>
  );
}
