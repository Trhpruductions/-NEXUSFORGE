"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, Download, Gamepad2, Globe, Laptop, Loader2, Monitor, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { DesktopUpdateCenter } from "@/components/desktop/desktop-update-center";
import { detectDevice, type DeviceKind } from "@/lib/detect-device";
import { cn } from "@/lib/utils";

type Manifest = {
  version: string;
  notes?: string[];
  downloadUrl: string;
  sha256?: string;
};

const card = "nfs-card p-5 sm:p-6";
const sectionTitle = "nf-heading text-sm font-bold uppercase tracking-[0.18em] text-white";
const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#9fd8ff,#2ea4ff_55%,#0b6fe0)] px-7 py-3 text-sm font-bold uppercase tracking-[0.14em] text-slate-950 shadow-[0_14px_40px_rgba(46,164,255,0.3)] transition hover:-translate-y-px";

/** The "Pick your device" cards. `suggestedFor` is the detected device that gets the badge on that card. */
const deviceOptions: { suggestedFor: DeviceKind; title: string; line: string; href: string; icon: typeof Monitor; hue: string }[] = [
  { suggestedFor: "windows", title: "Windows", line: "Get the Windows app.", href: "#get-the-app", icon: Monitor, hue: "[--hue:#38bdf8]!" },
  { suggestedFor: "other", title: "Any computer", line: "Use it in your browser. Nothing to install.", href: "/app", icon: Globe, hue: "[--hue:#22d3ee]!" },
  { suggestedFor: "mac", title: "Mac", line: "There's no Mac app. Use your browser.", href: "/app", icon: Laptop, hue: "[--hue:#f472b6]!" },
  { suggestedFor: "phone", title: "Phone or tablet", line: "Install it from your browser.", href: "#phone", icon: Smartphone, hue: "[--hue:#a78bfa]!" },
  { suggestedFor: "xbox", title: "Xbox", line: "Not tested yet. Try it in Edge.", href: "#xbox", icon: Gamepad2, hue: "[--hue:#34d399]!" },
];

/** Only things the desktop app (apps/desktop) really does. */
const windowsAppPerks = [
  "Its own window and taskbar icon",
  "Updates download on their own",
  "Start with Windows, if you switch it on in the tray menu",
  "Press F11 for full screen",
];

function DevicePicker() {
  // null until the browser has been checked, so the server HTML and the first client render match.
  const [device, setDevice] = useState<DeviceKind | null>(null);

  useEffect(() => {
    const { userAgent, platform, maxTouchPoints } = window.navigator;
    setDevice(detectDevice({ userAgent, platform, maxTouchPoints }));
  }, []);

  return (
    <section aria-labelledby="pick-heading">
      <h2 id="pick-heading" className={sectionTitle}>Pick your device</h2>
      {/* Flex rather than fixed columns, so a short last row stretches instead of leaving a hole. */}
      <ul className="mt-3 flex flex-wrap gap-3">
        {deviceOptions.map(({ suggestedFor, title, line, href, icon: Icon, hue }) => {
          const suggested = device === suggestedFor;
          return (
            <li key={title} className="flex grow basis-[calc(50%-0.375rem)] md:basis-[calc(33.333%-0.5rem)] xl:basis-0">
              <Link
                href={href}
                className={cn(
                  "nfs-card nfs-lift flex min-h-11 w-full flex-col items-start p-4",
                  hue,
                  suggested && "outline-2 outline-solid outline-amber-300",
                )}
              >
                <span className="nfs-tile mb-3 [--hue:inherit]!" aria-hidden="true"><Icon className="h-5 w-5" /></span>
                <span className="nf-heading text-base font-bold text-white">{title}</span>
                <span className="mt-1 text-sm leading-relaxed text-slate-300">{line}</span>
                {suggested ? (
                  <span className="mt-3 rounded-full border border-amber-300/60 bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-white">
                    Suggested for you
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The public download page body. The download link, version, checksum and release notes all come from
 * /desktop-update.json, the same release manifest the desktop app updates from.
 */
export function PublicDownload() {
  const manifestQuery = useQuery({
    queryKey: ["desktop-manifest"],
    queryFn: async () => {
      const response = await fetch("/desktop-update.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Manifest unavailable");
      return (await response.json()) as Manifest;
    },
  });
  const manifest = manifestQuery.data;

  return (
    <div className="space-y-5">
      <DesktopUpdateCenter webFallback={false} />

      <DevicePicker />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <section id="get-the-app" aria-labelledby="get-heading" className="nfs-card scroll-mt-24 p-5 sm:p-7">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-300">
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" /> Windows app
            </p>
            <h2 id="get-heading" className="nf-heading mt-2 text-2xl font-bold text-white">Get Nexus Forge for Windows</h2>
            {manifestQuery.isLoading ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking the latest version…
              </p>
            ) : manifest ? (
              <>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Version {manifest.version} for Windows 10 and 11. Installs in a few clicks. New versions download on their own and install when you restart or quit the app.
                </p>
                <a href={manifest.downloadUrl} className={cn(primaryButton, "mt-5 w-full sm:w-auto")}>
                  <Download className="h-4 w-4" aria-hidden="true" /> Download for Windows
                </a>
                {manifest.sha256 ? (
                  <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-3">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> SHA-256 checksum
                    </p>
                    <p className="mt-1 break-all font-mono text-xs leading-relaxed text-slate-400">{manifest.sha256}</p>
                  </div>
                ) : null}
              </>
            ) : (
              <p role="alert" className="mt-3 text-sm text-rose-200">The release manifest could not be loaded. Try again shortly.</p>
            )}
            <h3 className="mt-5 text-sm font-semibold text-white">Why use the Windows app?</h3>
            <ul className="mt-2 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
              {windowsAppPerks.map((perk) => (
                <li key={perk} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="install-heading" className={card}>
            <h2 id="install-heading" className={sectionTitle}>Install in three steps</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-300 marker:font-bold marker:text-amber-300">
              <li>Press <strong className="text-white">Download for Windows</strong> and run the installer.</li>
              <li>
                If Windows shows a blue &ldquo;Windows protected your PC&rdquo; screen, choose <strong className="text-white">More info</strong>, then{" "}
                <strong className="text-white">Run anyway</strong>. The installer isn&apos;t code-signed yet.
              </li>
              <li>Sign in with your Nexus Forge account. After that it downloads updates on its own and installs them when you restart or quit.</li>
            </ol>
          </section>

          <section aria-labelledby="devices-heading" className="grid gap-4 md:grid-cols-2">
            <h2 id="devices-heading" className="sr-only">Other ways to play</h2>
            <div id="xbox" className={cn(card, "nfs-lift scroll-mt-24 [--hue:#34d399]!")}>
              <span className="nfs-tile mb-4 [--hue:inherit]!" aria-hidden="true"><Gamepad2 className="h-5 w-5" /></span>
              <h3 className={sectionTitle}>
                Try it on Xbox
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                We haven&apos;t tested Xbox yet, so there&apos;s no Xbox app. You can try the website in the console&apos;s browser:
              </p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-300">
                <li>On your Xbox, open <strong className="text-white">Microsoft Edge</strong> (it&apos;s in My games &amp; apps).</li>
                <li>Go to <strong className="text-white">nfgcord.com</strong> and sign in.</li>
              </ol>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Voice chat and file uploads may not work there. A USB or Bluetooth keyboard makes typing much faster. If you try it,{" "}
                <Link href="/support#report" className="text-white underline underline-offset-2">tell us how it went</Link>.
              </p>
            </div>
            <div id="phone" className={cn(card, "nfs-lift scroll-mt-24 [--hue:#a78bfa]!")}>
              <span className="nfs-tile mb-4 [--hue:inherit]!" aria-hidden="true"><Smartphone className="h-5 w-5" /></span>
              <h3 className={sectionTitle}>
                Phone or tablet
              </h3>
              <p className="mt-3 text-sm text-slate-300">Open <strong className="text-white">nfgcord.com</strong> in your browser, then:</p>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                <li><strong className="text-white">Android, Chrome or Edge:</strong> menu, then <em>Install app</em></li>
                <li><strong className="text-white">iPhone or iPad:</strong> Share, then <em>Add to Home Screen</em></li>
              </ul>
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-5">
          <div className={card}>
            <h2 className={cn(sectionTitle, "inline-flex items-center gap-2")}>
              <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" /> What&apos;s new
            </h2>
            {manifest?.notes?.length ? (
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300">
                {manifest.notes.map((note) => (
                  <li key={note} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-400">Release notes appear here with each version.</p>
            )}
            {/* /app is private, so say that this one needs an account. */}
            <Link href="/app/updates" className="mt-3 inline-flex min-h-11 items-center text-sm text-white underline underline-offset-2">
              All updates (sign-in needed)
            </Link>
          </div>
          <div className={card}>
            <h2 className={sectionTitle}>Requirements</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300">
              <li>Windows 10 (1903) or Windows 11</li>
              <li>4 GB RAM and 500 MB of free disk space</li>
              <li>A microphone for voice channels</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
