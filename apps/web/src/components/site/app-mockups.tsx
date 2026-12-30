import Image from "next/image";
import type { ReactNode } from "react";
import { BarChart3, Hand, Hash, Headphones, LogOut, Mic, MonitorUp, PhoneOff, Radio, ShieldCheck, Smile, Timer, Video, Volume2 } from "lucide-react";
import { BadgeEmblem } from "@/components/profile/badge-emblem";
import { resolveBadgeByKey } from "@/lib/brand-badges";
import { cn } from "@/lib/utils";

/*
 * Static pictures of the app for the public site, built from markup so they never go stale
 * and never show other people's data. They are decorative, so they are hidden from screen readers;
 * the text next to them carries the meaning.
 */

/** A browser-style window around a picture of the app. */
export function DeviceFrame({ url, className, children }: { url: string; className?: string; children: ReactNode }) {
  return (
    <div aria-hidden="true" className={cn("relative w-full select-none", className)}>
      <div className="relative overflow-hidden rounded-[22px] border border-amber-400/25 bg-[#0b0f17] shadow-[0_30px_90px_rgba(46,164,255,0.18)]">
        <div className="flex items-center gap-1.5 border-b border-white/5 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
          <span className="ml-3 min-w-0 truncate rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-slate-400">{url}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

const serverRail = ["from-amber-300 to-amber-600", "from-violet-400 to-fuchsia-500", "from-sky-400 to-cyan-500", "from-emerald-400 to-teal-500"];
const channels = [
  { name: "general", unread: 0 },
  { name: "scrims", unread: 2 },
  { name: "highlights", unread: 0 },
  { name: "lfg", unread: 0 },
];
/* Made-up people, drawn as lettered gradients: no photos. */
const people = {
  Raven: "from-violet-300 to-fuchsia-400",
  Kade: "from-sky-300 to-cyan-400",
  Nova: "from-amber-200 to-amber-400",
  Ash: "from-emerald-200 to-emerald-400",
} as const;
type Person = keyof typeof people;
const chatMessages: Array<{ name: Person; color: string; text: string }> = [
  { name: "Raven", color: "text-violet-300", text: "Scrims at 9? I'll set up the bracket." },
  { name: "Kade", color: "text-sky-300", text: "In. Need one more for the 5-stack 🎮" },
  { name: "Nova", color: "text-amber-300", text: "Clip from last night is in #highlights 🔥" },
];
const pollOptions = [
  { label: "Harbor", width: "w-[68%]" },
  { label: "Citadel", width: "w-[40%]" },
];

function LetterAvatar({ name, className }: { name: Person; className?: string }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-slate-950", people[name], className)}>{name[0]}</span>
  );
}

/** A server with channels, a voice channel and a chat with a poll. `floating` adds two small cards around the window. */
export function ServerMockup({ className, floating = false }: { className?: string; floating?: boolean }) {
  return (
    <div aria-hidden="true" className={cn("relative mx-auto w-full max-w-xl select-none", className)}>
      <div className="nfs-glow" />
      <div className="relative">
        <DeviceFrame url="nfgcord.com/app">
          <div className="grid h-[400px] grid-cols-[44px_minmax(0,1fr)] sm:h-[430px] sm:grid-cols-[52px_132px_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-3 border-r border-white/5 bg-[#080b12] py-3">
              <Image src="/brand/nexusforge-emblem-256.png" alt="" width={30} height={30} className="h-7 w-7 rounded-lg sm:h-8 sm:w-8" />
              <span className="h-px w-6 bg-white/10" />
              {serverRail.map((gradient, index) => (
                <span key={gradient} className={cn("relative h-7 w-7 rounded-[12px] bg-gradient-to-br sm:h-8 sm:w-8", gradient, index === 0 ? "nfs-server-on" : "opacity-80")}>
                  {index === 1 ? <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">3</span> : null}
                </span>
              ))}
            </div>
            <div className="hidden flex-col gap-1 border-r border-white/5 bg-[#0d1119] p-2.5 text-[12px] text-slate-400 sm:flex">
              <p className="mb-2 truncate border-b border-white/5 pb-2 text-[12px] font-bold text-white">Night Raid</p>
              {channels.map((channel, index) => (
                <p key={channel.name} className={cn("flex items-center gap-1 rounded-md px-1.5 py-1", index === 0 ? "bg-amber-500/15 text-white" : channel.unread ? "font-semibold text-slate-100" : "")}>
                  <Hash className="h-3 w-3 shrink-0" /> <span className="truncate">{channel.name}</span>
                  {channel.unread ? <span className="ml-auto rounded-full bg-rose-600 px-1.5 text-[9px] font-bold leading-4 text-white">{channel.unread}</span> : null}
                </p>
              ))}
              <p className="mt-2 flex items-center gap-1 px-1.5 py-1 text-emerald-300"><Volume2 className="h-3 w-3" /> Squad VC</p>
              <div className="ml-4 space-y-2">
                {(["Raven", "Kade", "Nova"] as const).map((name, index) => (
                  <p key={name} className="flex items-center gap-1.5 text-[11px] text-slate-300">
                    <LetterAvatar name={name} className={cn("h-4 w-4 text-[8px]", index === 0 && "ring-2 ring-emerald-400")} /> {name}
                  </p>
                ))}
              </div>
            </div>
            <div className="flex min-w-0 flex-col bg-[linear-gradient(180deg,rgba(46,164,255,0.05),transparent_35%)] p-3">
              <p className="mb-3 flex items-center gap-1 border-b border-white/5 pb-2 text-[12px] font-semibold text-white"><Hash className="h-3 w-3 text-slate-500" /> general</p>
              <div className="min-h-0 flex-1 space-y-2.5 overflow-hidden">
                {chatMessages.map((message) => (
                  <div key={message.name} className="flex gap-2">
                    <LetterAvatar name={message.name} className="mt-0.5 h-7 w-7 text-[11px]" />
                    <div className="min-w-0">
                      <p className={cn("text-[12px] font-semibold", message.color)}>{message.name}</p>
                      <p className="text-[12px] leading-snug text-slate-200">{message.text}</p>
                      {message.name === "Kade" ? (
                        <p className="mt-1 flex gap-1 text-[10px] text-slate-200">
                          <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5">🔥 3</span>
                          <span className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5">👍 2</span>
                          <span className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5">+</span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
                <div className="ml-9 space-y-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-2 text-[11px] text-slate-200">
                  <p className="flex items-center gap-1.5 font-semibold"><BarChart3 className="h-3 w-3 shrink-0 text-amber-300" /> Poll · Map for tonight?</p>
                  {pollOptions.map((option) => (
                    <div key={option.label} className="relative overflow-hidden rounded-md bg-white/5 px-2 py-0.5">
                      <span className={cn("absolute inset-y-0 left-0 bg-[linear-gradient(90deg,rgba(46,164,255,0.45),rgba(167,139,250,0.35))]", option.width)} />
                      <span className="relative">{option.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.08] px-2 py-1.5">
                <LetterAvatar name="Raven" className="nfs-speaking h-5 w-5 text-[9px]" />
                <span className="nfs-bars flex h-3 items-end gap-0.5 text-emerald-300"><span className="h-full" /><span className="h-2" /><span className="h-full" /></span>
                <span className="min-w-0 truncate text-[11px] font-semibold text-emerald-200">Squad VC</span>
                <span className="ml-auto flex gap-1 text-slate-200"><Mic className="h-3.5 w-3.5" /><Headphones className="h-3.5 w-3.5" /><PhoneOff className="h-3.5 w-3.5 text-rose-300" /></span>
              </div>
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-white/[0.05] px-2 py-1.5 text-[11px] text-slate-500">
                <span className="truncate">Message #general</span> <Smile className="ml-auto h-3 w-3 shrink-0" />
              </div>
            </div>
          </div>
        </DeviceFrame>
        {floating ? (
          <>
            <div className="nfs-float -right-3 -top-7 hidden items-center gap-2.5 px-3 py-2 sm:flex lg:-right-5">
              <Image src="/brand/nexusforge-emblem-256.png" alt="" width={28} height={28} className="h-7 w-7 rounded-lg" />
              <span>
                <span className="block text-[12px] font-semibold text-white">Nova</span>
                <span className="mt-0.5 inline-block rounded-full border border-violet-300/40 bg-violet-500/20 px-2 text-[10px] font-semibold text-violet-100">Squad badge</span>
              </span>
            </div>
            <div className="nfs-float nfs-float-late -bottom-9 -left-3 hidden items-center gap-3 px-3.5 py-2.5 sm:flex lg:-left-6">
              <span className="flex -space-x-2">
                {(["Raven", "Kade", "Nova"] as const).map((name) => (
                  <LetterAvatar key={name} name={name} className="h-7 w-7 border-2 border-[#121a2a] text-[11px]" />
                ))}
              </span>
              <span>
                <span className="block text-[12px] font-semibold text-white">Squad VC</span>
                <span className="block text-[11px] text-emerald-300">3 in voice</span>
              </span>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

const voiceMembers = [
  { name: "Raven", gradient: "from-violet-400 to-fuchsia-500", speaking: true },
  { name: "Kade", gradient: "from-sky-400 to-cyan-500", speaking: false },
  { name: "Nova", gradient: "from-amber-300 to-amber-600", speaking: false },
  { name: "Ash", gradient: "from-emerald-400 to-teal-500", speaking: false },
];

/** A voice channel with people, a screen share and the call controls. */
export function VoiceMockup({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative mx-auto w-full max-w-xl select-none", className)}>
      <div className="nfs-glow" />
      <div className="relative">
        <DeviceFrame url="nfgcord.com/app/voice">
          <div className="flex h-[400px] flex-col gap-3 p-3 sm:h-[430px] sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-300"><Volume2 className="h-3.5 w-3.5" /> Squad VC</p>
              <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">4 connected</span>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-2 sm:gap-3">
              <div className="col-span-2 flex items-center gap-3 rounded-xl border border-sky-400/25 bg-sky-500/[0.08] px-3 py-2">
                <MonitorUp className="h-5 w-5 shrink-0 text-sky-200" />
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold text-white">Kade is sharing a screen</p>
                  <p className="text-[11px] text-slate-400">HD screen share</p>
                </div>
              </div>
              {voiceMembers.map((member) => (
                <div
                  key={member.name}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 rounded-xl border bg-white/[0.03] p-2",
                    member.speaking ? "border-emerald-400/60 shadow-[0_0_20px_rgba(52,211,153,0.2)]" : "border-white/5",
                  )}
                >
                  <span className={cn("h-9 w-9 rounded-full bg-gradient-to-br ring-2 sm:h-10 sm:w-10", member.gradient, member.speaking ? "ring-emerald-400" : "ring-transparent")} />
                  <p className="text-[12px] font-semibold text-slate-100">{member.name}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-slate-100"><Mic className="h-4 w-4" /></span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-slate-100"><Video className="h-4 w-4" /></span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-500/30 text-sky-100"><MonitorUp className="h-4 w-4" /></span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-slate-100"><Headphones className="h-4 w-4" /></span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/80 text-white"><PhoneOff className="h-4 w-4" /></span>
            </div>
          </div>
        </DeviceFrame>
      </div>
    </div>
  );
}

const listeners = [
  "from-sky-400 to-cyan-500", "from-violet-400 to-fuchsia-500", "from-emerald-400 to-teal-500", "from-amber-300 to-amber-600", "from-rose-300 to-pink-500",
  "from-sky-300 to-indigo-500", "from-teal-300 to-emerald-600", "from-fuchsia-300 to-violet-600", "from-cyan-300 to-sky-600", "from-slate-300 to-slate-500",
];

/** A stage channel: speakers up front, everyone else listening. */
export function StageMockup({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative mx-auto w-full max-w-xl select-none", className)}>
      <div className="nfs-glow" />
      <div className="relative">
        <DeviceFrame url="nfgcord.com/app/stage">
          <div className="flex h-[400px] flex-col gap-3 p-3 sm:h-[430px] sm:p-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-3">
              <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-white"><Radio className="h-4 w-4 shrink-0 text-violet-300" /> <span className="truncate">Friday finals watch party</span></p>
              <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold tracking-[0.16em] text-rose-200">LIVE</span>
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Speakers</p>
            <div className="grid grid-cols-3 gap-2">
              {(["Raven", "Kade", "Nova"] as const).map((name, index) => (
                <div key={name} className="flex flex-col items-center gap-2 rounded-xl border border-white/5 bg-white/[0.03] py-3">
                  <LetterAvatar name={name} className={cn("h-12 w-12 text-base sm:h-14 sm:w-14", index === 0 && "nfs-speaking")} />
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-100">
                    {name}
                    {index === 0 ? <span className="nfs-bars flex h-3 items-end gap-0.5 text-emerald-300"><span className="h-full" /><span className="h-2" /><span className="h-full" /></span> : null}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Listening</p>
            <div className="flex flex-wrap items-center gap-2">
              {listeners.map((gradient) => (
                <span key={gradient} className={cn("h-7 w-7 rounded-full bg-gradient-to-br opacity-80 sm:h-8 sm:w-8", gradient)} />
              ))}
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300">+ more</span>
            </div>
            <p className="flex w-fit items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-100">
              <Hand className="h-3.5 w-3.5" /> 2 hands raised
            </p>
            <div className="mt-auto flex items-center justify-center gap-2">
              <span className="flex h-9 items-center gap-1.5 rounded-full bg-violet-500/30 px-4 text-[12px] font-semibold text-violet-100"><Hand className="h-4 w-4" /> Raise hand</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/80 text-white"><LogOut className="h-4 w-4" /></span>
            </div>
          </div>
        </DeviceFrame>
      </div>
    </div>
  );
}

const profileBadges = ["beta-user", "verified-member", "creator", "rep"];

/** A profile: banner, avatar, badges and a short bio. */
export function ProfileMockup({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative mx-auto w-full max-w-xl select-none", className)}>
      <div className="nfs-glow" />
      <div className="relative">
        <DeviceFrame url="nfgcord.com/app/profile">
          <div className="flex h-[400px] flex-col sm:h-[430px]">
            <div className="h-28 shrink-0 bg-[linear-gradient(120deg,#0b6fe0,#7c3aed_55%,#22d3ee)] sm:h-32" />
            <div className="flex flex-1 flex-col gap-3 px-4 pb-4">
              <div className="relative -mt-10 w-fit">
                <LetterAvatar name="Nova" className="h-20 w-20 border-4 border-[#0b0f17] text-3xl" />
                <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full border-[3px] border-[#0b0f17] bg-emerald-400" />
              </div>
              <div>
                <p className="text-lg font-semibold text-white">Nova</p>
                <p className="text-[12px] text-slate-400">Playing ranked</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {profileBadges.map((key) => (
                  <span key={key} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] p-1.5 sm:pr-2.5">
                    <BadgeEmblem badgeKey={key} size={28} />
                    <span className="hidden text-[11px] font-semibold text-slate-200 sm:inline">{resolveBadgeByKey(key)?.label}</span>
                  </span>
                ))}
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">About me</p>
                <p className="mt-1 text-[12px] leading-snug text-slate-200">Night Raid captain. Clips in #highlights.</p>
              </div>
              <p className="mt-auto text-[11px] text-slate-500">Member since the beta</p>
            </div>
          </div>
        </DeviceFrame>
      </div>
    </div>
  );
}

const auditRows: Array<{ name: Person; text: string; time: string }> = [
  { name: "Raven", text: "Raven timed out a member for 10 minutes", time: "2m ago" },
  { name: "Nova", text: "AutoMod blocked a link in #general", time: "6m ago" },
  { name: "Kade", text: "Kade turned on slowmode in #lfg", time: "14m ago" },
  { name: "Ash", text: "Nova gave Ash the Moderator role", time: "1h ago" },
];

/** A chat that AutoMod just stepped into, with the audit log underneath. */
export function ModerationMockup({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative mx-auto w-full max-w-xl select-none", className)}>
      <div className="nfs-glow" />
      <div className="relative">
        <DeviceFrame url="nfgcord.com/app/settings/moderation">
          <div className="flex h-[400px] flex-col gap-3 overflow-hidden p-3 sm:h-[430px] sm:p-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2">
              <p className="flex items-center gap-1 text-[12px] font-semibold text-white"><Hash className="h-3 w-3 text-slate-500" /> general</p>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-300"><Timer className="h-3 w-3" /> Slowmode: 10s</span>
            </div>
            <div className="flex gap-2">
              <LetterAvatar name="Kade" className="mt-0.5 h-7 w-7 text-[11px]" />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-sky-300">Kade</p>
                <p className="text-[12px] leading-snug text-slate-200">Good games tonight, everyone.</p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 p-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-rose-300" />
              <p className="text-[12px] leading-snug text-rose-100">AutoMod blocked a message from a new member: invite link</p>
            </div>
            <p className="mt-1 border-t border-white/5 pt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Audit log</p>
            <div className="space-y-1.5">
              {auditRows.map((row, index) => (
                <div key={row.text} className={cn("items-center gap-2 rounded-lg bg-white/[0.03] px-2 py-1.5", index === 3 ? "hidden sm:flex" : "flex")}>
                  <LetterAvatar name={row.name} className="h-6 w-6 text-[10px]" />
                  <p className="min-w-0 flex-1 text-[11px] leading-snug text-slate-200">{row.text}</p>
                  <span className="shrink-0 text-[10px] text-slate-500">{row.time}</span>
                </div>
              ))}
            </div>
          </div>
        </DeviceFrame>
      </div>
    </div>
  );
}
