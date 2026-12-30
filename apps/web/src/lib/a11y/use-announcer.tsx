"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createAnnouncer, type Announcer } from "@/lib/a11y/announcer";

type Entry = { id: number; text: string };

/**
 * Throttled screen reader announcements (see announcer.ts). Render <LiveLog entries={...} /> once, and call
 * announce() for each thing that arrives. `resetKey` (the open channel) drops anything still queued when it changes.
 */
export function useAnnouncer(resetKey?: unknown, intervalMs = 2000) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const announcer = useRef<Announcer | null>(null);
  const nextId = useRef(0);

  useEffect(() => {
    const instance = createAnnouncer({
      intervalMs,
      // Only the last few stay in the page: the log is read as things are added, not re-read later.
      onAnnounce: (text) => setEntries((current) => [...current.slice(-2), { id: (nextId.current += 1), text }]),
    });
    announcer.current = instance;
    setEntries([]);
    return () => {
      instance.cancel();
      if (announcer.current === instance) announcer.current = null;
    };
  }, [resetKey, intervalMs]);

  const announce = useCallback((text: string) => announcer.current?.push(text), []);
  return { entries, announce };
}

/** The hidden live region: polite, so it waits for the screen reader to finish what it is saying. */
export function LiveLog({ entries, label }: { entries: Entry[]; label: string }) {
  return (
    <div role="log" aria-live="polite" aria-relevant="additions" aria-label={label} className="sr-only">
      {entries.map((entry) => (
        <p key={entry.id}>{entry.text}</p>
      ))}
    </div>
  );
}
