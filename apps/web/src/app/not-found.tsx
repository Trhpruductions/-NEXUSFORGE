import Link from "next/link";
import { Code2, Download, LifeBuoy, Sparkles, Tag } from "lucide-react";
import { ExperienceShell } from "@/components/layout/experience-shell";

export const metadata = { title: "Page not found" };

const PLACES = [
  { icon: Sparkles, title: "Features", text: "Servers, voice, video, bots and more.", href: "/features" },
  { icon: Tag, title: "Pricing", text: "What's free and what Core+ adds.", href: "/pricing" },
  { icon: Download, title: "Download", text: "The Windows app, or use your browser.", href: "/download" },
  { icon: Code2, title: "Developers", text: "Build bots and sign-in for your app.", href: "/developer" },
  { icon: LifeBuoy, title: "Support", text: "Help articles, status and contact.", href: "/support" },
];

export default function NotFound() {
  return (
    <ExperienceShell
      eyebrow="Error 404"
      title="We couldn't find that page"
      subtitle="The link may be broken, or the page may have moved. Try one of these instead."
      actions={[
        { label: "Home page", href: "/", tone: "ghost" },
        { label: "Open the app", href: "/app", tone: "primary" },
      ]}
      siteLook
    >
      <nav aria-label="Popular pages">
        <ul className="nfs-cycle grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PLACES.map((place) => (
            <li key={place.href}>
              <Link href={place.href} className="nfs-card nfs-lift flex h-full flex-col p-5">
                <span className="nfs-tile mb-4"><place.icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="text-base font-semibold text-white">{place.title}</span>
                <span className="mt-1 text-sm text-slate-400">{place.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </ExperienceShell>
  );
}
