"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, Copy, KeyRound, MessageSquare, Webhook, type LucideIcon } from "lucide-react";
import { nextTabIndex } from "@/lib/a11y/tab-keys";
import { copyToClipboard, type CopyStatus } from "@/lib/clipboard";
import { WEBHOOK_VERIFY_EXAMPLE } from "@/lib/webhook-verify-example";

const linkClass = "font-semibold text-amber-200 underline underline-offset-4 hover:text-white";

const steps: Array<{ title: string; body: ReactNode }> = [
  {
    title: "Create an app",
    body: (
      <>
        Make a bot on the <Link href="/developer/applications" className={linkClass}>Applications</Link> page, or register an app for Sign in with Nexus Forge
        in <Link href="/developer/settings" className={linkClass}>Developer settings</Link>. Both need a Nexus Forge account.
      </>
    ),
  },
  {
    title: "Build it",
    body: (
      <>
        Add your bot to a server you own and set up its /commands and replies in that server&apos;s settings. Add redirect URLs to your sign-in app, and a{" "}
        <Link href="/developer/webhooks" className={linkClass}>webhook URL</Link> if you want events.
      </>
    ),
  },
  {
    title: "Ship it",
    body: "New bots start out public, so server owners can find yours or add it with its invite code. Each owner sets up the commands for their server. Your sign-in app lets people use their Nexus Forge account on your site.",
  },
];

const AUTHORIZE_LINK =
  "https://nfgcord.com/api/oauth/authorize?response_type=code&client_id=YOUR_CLIENT_ID&redirect_uri=https%3A%2F%2Fyour-site.example%2Fcallback&scope=identify%20email&state=RANDOM_STATE";

const TOKEN_REQUEST = [
  "curl -X POST https://nfgcord.com/api/oauth/token \\",
  "  -d grant_type=authorization_code \\",
  "  -d client_id=YOUR_CLIENT_ID \\",
  "  -d client_secret=YOUR_CLIENT_SECRET \\",
  "  -d code=CODE_FROM_REDIRECT \\",
  "  -d redirect_uri=https://your-site.example/callback",
  "",
  "# Response",
  '{"access_token":"…","token_type":"Bearer","expires_in":…}',
].join("\n");

const USERINFO_REQUEST = [
  "curl https://nfgcord.com/api/oauth/userinfo \\",
  '  -H "Authorization: Bearer ACCESS_TOKEN"',
  "",
  "# Response (email only with the email scope)",
  '{"id":"…","username":"…","display_name":"…","avatar":"…","email":"…"}',
].join("\n");

const TEMPLATE_EXAMPLE = "GG {user}! {bot} logged your scrim in #{channel}: {args}";
const TEMPLATE_RESULT = "GG @Raven! ScrimBot logged your scrim in #scrims: 5v5 at 9pm";

const variables = [
  { token: "{user} or {mention}", meaning: "Mentions the person who ran the command" },
  { token: "{userName}", meaning: "Their username" },
  { token: "{forge}", meaning: "The server's name" },
  { token: "{channel}", meaning: "The channel's name" },
  { token: "{args}", meaning: "What they typed after the command, or none" },
  { token: "{command}", meaning: "The command's name" },
  { token: "{bot}", meaning: "The bot's name" },
];

const events = [
  { name: "bot.app.created", text: "You created a bot." },
  { name: "bot.app.updated", text: "You changed a bot's details." },
  { name: "bot.app.deleted", text: "You deleted a bot." },
  { name: "bot.installation.created", text: "A server owner added your bot, or added it again." },
  { name: "bot.command.executed", text: "A command ran through the command API. Typing a command in chat does not send this yet." },
  { name: "webhook.test", text: "You pressed Test on the webhooks page. Its body has event, timestamp, subscriptionId and message, with no payload." },
];

const SAMPLE_EVENT = JSON.stringify(
  {
    event: "bot.command.executed",
    timestamp: "2026-01-15T18:30:00.000Z",
    payload: {
      forgeId: "00000000-0000-4000-8000-000000000001",
      commandId: "00000000-0000-4000-8000-000000000002",
      commandName: "scrim",
      botId: "00000000-0000-4000-8000-000000000003",
      botName: "ScrimBot",
      executedById: "00000000-0000-4000-8000-000000000004",
      executedByUsername: "Raven",
      requiredPermission: "NONE",
      createdAt: "2026-01-15T18:30:00.000Z",
    },
  },
  null,
  2,
);

/** A dark code panel that scrolls sideways inside itself, with a Copy button. */
function CodeBlock({ label, code, wrap = false }: { label: string; code: string; wrap?: boolean }) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<number | undefined>(undefined);

  const copy = async () => {
    try {
      await copyToClipboard(code);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), 2000);
  };

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#0a0d13]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 py-1 pl-4 pr-1">
        <p className="min-w-0 text-xs font-semibold text-slate-400">{label}</p>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-amber-200 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-300"
        >
          {status === "copied" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          <span aria-live="polite">{status === "copied" ? "Copied" : status === "failed" ? "Copy failed" : "Copy"}</span>
        </button>
      </div>
      <pre
        tabIndex={0}
        aria-label={label}
        className={`${wrap ? "whitespace-pre-wrap break-all" : "overflow-x-auto"} rounded-none! border-0! p-4 text-xs leading-relaxed text-slate-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-300`}
      >
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

function SignInExample() {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-slate-400">1. Send people to this link. They see which app is asking and press Allow or Cancel.</p>
      <CodeBlock label="Sign-in link" code={AUTHORIZE_LINK} wrap />
      <p className="text-sm leading-relaxed text-slate-400">
        Make state a new random value each time and check it when they come back, to stop forged requests. The redirect URL must match one you registered exactly.
      </p>
      <p className="text-sm leading-relaxed text-slate-400">
        2. From your server, swap the code for a token. A code works once and expires after 10 minutes. Keep the client secret on your server, never in a browser.
      </p>
      <CodeBlock label="Exchange the code (curl)" code={TOKEN_REQUEST} />
      <p className="text-sm leading-relaxed text-slate-400">3. Ask who signed in.</p>
      <CodeBlock label="Read the profile (curl)" code={USERINFO_REQUEST} />
    </div>
  );
}

function WebhookExample() {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-slate-400">
        Every delivery is a POST with an X-NexusForge-Signature header. Check it before you trust the body, and reject anything more than 5 minutes old.
      </p>
      <CodeBlock label="Webhook receiver (Node.js and Express)" code={WEBHOOK_VERIFY_EXAMPLE} />
      <div className="space-y-2 text-sm leading-relaxed text-slate-400">
        <p>Other headers on each delivery:</p>
        <ul className="space-y-1 break-all font-mono text-xs text-slate-300">
          <li>X-NexusForge-Webhook-Event</li>
          <li>X-NexusForge-Webhook-Subscription-Id</li>
          <li>X-NexusForge-Webhook-Delivered-At</li>
        </ul>
        <p>The body is JSON with event, timestamp and payload. Your URL has to be a public address.</p>
      </div>
    </div>
  );
}

function CommandExample() {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-slate-400">
        A command&apos;s reply is a template. The server owner writes it when adding the command, and can limit the command to people with a permission, such as moderators.
      </p>
      <CodeBlock label="Reply template" code={TEMPLATE_EXAMPLE} />
      <p className="text-sm leading-relaxed text-slate-400">
        If Raven types a command with &quot;5v5 at 9pm&quot; after it in #scrims, and the bot is called ScrimBot, the reply reads:
      </p>
      <p className="rounded-xl border border-white/10 bg-[#0d1119] p-4 text-sm text-slate-200">{TEMPLATE_RESULT}</p>
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        {variables.map((variable) => (
          <div key={variable.token} className="sm:contents">
            <dt className="font-mono text-xs text-amber-200">{variable.token}</dt>
            <dd className="text-slate-400">{variable.meaning}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const tabs: Array<{ id: string; label: string; icon: LucideIcon; Panel: () => ReactNode }> = [
  { id: "sign-in", label: "Sign in with Nexus Forge", icon: KeyRound, Panel: SignInExample },
  { id: "webhooks", label: "Verify webhooks", icon: Webhook, Panel: WebhookExample },
  { id: "commands", label: "Command replies", icon: MessageSquare, Panel: CommandExample },
];

function CodeExamples() {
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
      <div role="tablist" aria-label="Code examples" className="flex flex-col gap-2 sm:flex-row sm:flex-wrap" onKeyDown={onKeyDown}>
        {tabs.map((item, index) => (
          <button
            key={item.id}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`developer-example-tab-${item.id}`}
            aria-selected={index === selected}
            aria-controls="developer-example-panel"
            tabIndex={index === selected ? 0 : -1}
            onClick={() => setSelected(index)}
            className="nfs-tab inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
          >
            <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="developer-example-panel" tabIndex={0} aria-labelledby={`developer-example-tab-${tab.id}`} className="rounded-2xl">
        {/* Keyed so the entrance plays again on each switch. */}
        <div key={tab.id} className="nfs-panel-in min-w-0">
          <tab.Panel />
        </div>
      </div>
    </>
  );
}

/** How to build on Nexus Forge: the steps, working examples and the webhook events. Shown to everyone. */
export function DeveloperQuickstart() {
  return (
    <div className="mb-8 space-y-8">
      <section aria-labelledby="developer-how" className="space-y-4">
        <h2 id="developer-how" className="nf-heading text-xl font-semibold text-white">How it works</h2>
        <ol className="nfs-cycle grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="nfs-card p-5">
              <span className="nfs-tile font-semibold" aria-hidden="true">{index + 1}</span>
              <h3 className="mt-4 text-base font-semibold text-white">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="developer-examples" className="space-y-4">
        <h2 id="developer-examples" className="nf-heading text-xl font-semibold text-white">Code examples</h2>
        <CodeExamples />
      </section>

      <section aria-labelledby="developer-events" className="space-y-4">
        <header>
          <h2 id="developer-events" className="nf-heading text-xl font-semibold text-white">Webhook events</h2>
          <p className="text-sm text-slate-400">Events about your own bots. A webhook with no events picked gets all of them.</p>
        </header>
        <ul className="nfs-card divide-y divide-white/10 px-5">
          {events.map((event) => (
            <li key={event.name} className="py-3">
              <code className="break-all font-mono text-xs text-amber-200">{event.name}</code>
              <p className="mt-1 text-sm text-slate-400">{event.text}</p>
            </li>
          ))}
        </ul>
        <CodeBlock label="Sample bot.command.executed body" code={SAMPLE_EVENT} />
      </section>
    </div>
  );
}
