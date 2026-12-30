/**
 * Screen reader announcements for things that arrive on their own (new chat messages). Plain logic with injectable
 * timers so it can be unit tested; use-announcer.ts wires it to React.
 *
 * A busy channel can post several messages a second. Reading each one out would drown the person, so announcements
 * are throttled: at most one every `intervalMs`, and whatever arrived in between is spoken together (or, past
 * `maxItems`, summed up as a count plus the latest one).
 */

export type AnnouncerOptions = {
  onAnnounce: (text: string) => void;
  /** Minimum time between two announcements. */
  intervalMs?: number;
  /** How many queued items are read out in full before switching to a count. */
  maxItems?: number;
  now?: () => number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
};

export type Announcer = {
  push: (text: string) => void;
  /** Drops anything still waiting (the channel changed, the component unmounted). */
  cancel: () => void;
};

/** Several queued items as one sentence. */
export function summarize(items: string[], maxItems = 3): string {
  if (items.length <= maxItems) return items.join(" ... ");
  return `${items.length} new messages. Latest: ${items[items.length - 1]}`;
}

export function createAnnouncer({
  onAnnounce,
  intervalMs = 2000,
  maxItems = 3,
  now = () => Date.now(),
  setTimer = (callback, ms) => setTimeout(callback, ms),
  clearTimer = (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
}: AnnouncerOptions): Announcer {
  let pending: string[] = [];
  let timer: unknown = null;
  let lastAt = Number.NEGATIVE_INFINITY;

  const flush = () => {
    timer = null;
    if (!pending.length) return;
    const text = summarize(pending, maxItems);
    pending = [];
    lastAt = now();
    onAnnounce(text);
  };

  return {
    push(text) {
      const trimmed = text.trim();
      if (!trimmed) return;
      pending.push(trimmed);
      if (timer !== null) return;
      const wait = lastAt + intervalMs - now();
      if (wait <= 0) flush();
      else timer = setTimer(flush, wait);
    },
    cancel() {
      if (timer !== null) clearTimer(timer);
      timer = null;
      pending = [];
    },
  };
}

/** Shortens text for speech: one line, at most `max` characters. */
export function speakable(text: string, max = 180): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/**
 * A chat message as it should be read out: spoilers stay hidden, formatting marks are dropped, and a message with no
 * text says what it carries instead. `text` should already be decoded (lib/plain-text).
 */
export function messageSpeech(author: string, text: string, extras: { attachments?: number; sticker?: boolean; poll?: boolean } = {}): string {
  const body = text
    .replace(/\|\|[\s\S]+?\|\|/g, "(spoiler)")
    .replace(/<@[0-9a-f-]{36}>/gi, "@someone")
    .replace(/```[\s\S]*?```/g, "(code)")
    .replace(/(\*\*|__|~~|`)/g, "");
  let said = speakable(body);
  if (extras.poll) said = said ? `poll: ${said}` : "started a poll";
  else if (extras.sticker && !said) said = "sent a sticker";
  else if (extras.attachments && (!said || said === "Shared a file")) said = extras.attachments === 1 ? "shared a file" : `shared ${extras.attachments} files`;
  return `${author}: ${said || "sent a message"}`;
}
