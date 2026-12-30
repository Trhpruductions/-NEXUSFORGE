"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight, Check, Mic2, Radio, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { ModerationMockup, ProfileMockup, StageMockup, VoiceMockup } from "@/components/site/app-mockups";
import { nextTabIndex } from "@/lib/a11y/tab-keys";

type Tab = {
  id: string;
  label: string;
  icon: LucideIcon;
  title: string;
  lead: string;
  points: string[];
  link: { href: string; label: string };
  Mockup: (props: { className?: string }) => ReactNode;
};

/** Only things that exist in the app today. */
const tabs: Tab[] = [
  {
    id: "voice",
    label: "Voice & video",
    icon: Mic2,
    title: "Hang out in voice.",
    lead: "Drop into a voice channel to talk, turn your camera on or share your screen, all in the same call.",
    points: ["Camera and screen share at the same time", "Push-to-talk and noise suppression", "HD screen share on the free plan"],
    link: { href: "/features#voice", label: "More about voice" },
    Mockup: VoiceMockup,
  },
  {
    id: "stages",
    label: "Stages",
    icon: Radio,
    title: "Run events on a stage.",
    lead: "For watch parties, Q&As and big announcements: a few people speak and everyone else listens.",
    points: ["Speakers up front while everyone else listens", "Listeners raise a hand to ask to speak", "Stage moderators choose who speaks"],
    link: { href: "/features#voice", label: "More about stages" },
    Mockup: StageMockup,
  },
  {
    id: "profiles",
    label: "Profiles",
    icon: Sparkles,
    title: "Make your profile yours.",
    lead: "Show who you are with a banner, an avatar, a bio and your badges.",
    points: ["Badges on your profile, each with its own emblem", "A banner and an animated avatar on the free plan", "Try gear on in 3D in the shop"],
    link: { href: "/pricing", label: "See what's free" },
    Mockup: ProfileMockup,
  },
  {
    id: "moderation",
    label: "Moderation",
    icon: ShieldCheck,
    title: "Keep the chat clean.",
    lead: "Set AutoMod up for your server, and give your moderators what they need to step in.",
    points: ["AutoMod blocks banned words, links and invite spam", "Timeouts, slowmode and bans that stick", "Bans, timeouts and AutoMod blocks land in the audit log"],
    link: { href: "/features#moderation", label: "More about moderation" },
    Mockup: ModerationMockup,
  },
];

/** Tabs that each show one part of the app. Nothing moves on its own. */
export function HomeShowcase() {
  const [selected, setSelected] = useState(0);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const tab = tabs[selected];

  const onKeyDown = (event: KeyboardEvent) => {
    const next = nextTabIndex(selected, event.key, tabs.length);
    if (next === null) return;
    event.preventDefault();
    setSelected(next);
    buttons.current[next]?.focus();
  };

  return (
    <>
      <div role="tablist" aria-label="Parts of the app" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" onKeyDown={onKeyDown}>
        {tabs.map((item, index) => (
          <button
            key={item.id}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`showcase-tab-${item.id}`}
            aria-selected={index === selected}
            aria-controls="showcase-panel"
            tabIndex={index === selected ? 0 : -1}
            onClick={() => setSelected(index)}
            className="nfs-tab inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
          >
            <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="showcase-panel" tabIndex={0} aria-labelledby={`showcase-tab-${tab.id}`} className="mt-8 rounded-2xl">
        {/* Keyed so the entrance plays again on each switch. */}
        <div key={tab.id} className="nfs-panel-in grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="min-w-0 space-y-4">
            <h3 className="text-2xl font-semibold text-white">{tab.title}</h3>
            <p className="max-w-md leading-relaxed text-slate-400">{tab.lead}</p>
            <ul className="space-y-2.5 text-sm text-slate-300">
              {tab.points.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" /> {point}
                </li>
              ))}
            </ul>
            <Link href={tab.link.href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-amber-200 hover:text-white">
              {tab.link.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="min-w-0">
            <tab.Mockup />
          </div>
        </div>
      </div>
    </>
  );
}
