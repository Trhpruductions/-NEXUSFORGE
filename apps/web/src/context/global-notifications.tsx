"use client";

import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from "react";

export type DesktopUpdateState = {
  checking: boolean;
  available: boolean;
  forceRequired?: boolean;
  downloading: boolean;
  downloaded: boolean;
  downloadPercent?: number;
  currentVersion: string;
  latestVersion: string | null;
  lastError: string | null;
};

type UpdateNotification = {
  id: string;
  type: "update" | "info" | "success" | "error";
  message: string;
  action?: { label: string; callback: () => void };
  dismissible?: boolean;
};

type GlobalNotificationContextType = {
  updateState: DesktopUpdateState | null;
  setUpdateState: (state: DesktopUpdateState | null) => void;
  notifications: UpdateNotification[];
  addNotification: (notification: Omit<UpdateNotification, "id">) => string;
  removeNotification: (id: string) => void;
  clearAll: () => void;
  /** Stops the auto-dismiss countdown while someone is reading or using the toasts (hovered or focused). */
  pauseAutoDismiss: (paused: boolean) => void;
};

const GlobalNotificationContext = createContext<GlobalNotificationContextType | undefined>(undefined);

const AUTO_DISMISS_MS = 5000;

type Countdown = { remaining: number; startedAt: number; handle: ReturnType<typeof setTimeout> | null };

export function GlobalNotificationProvider({ children }: { children: ReactNode }) {
  const [updateState, setUpdateState] = useState<DesktopUpdateState | null>(null);
  const [notifications, setNotifications] = useState<UpdateNotification[]>([]);
  // Auto-dismiss countdowns per toast. They pause (keeping the time left) while the toasts are hovered or focused,
  // so nobody loses a message halfway through reading it or while tabbing to its button (WCAG 2.2.1).
  const countdowns = useRef(new Map<string, Countdown>());
  const paused = useRef(false);

  const removeNotification = useCallback((id: string) => {
    const countdown = countdowns.current.get(id);
    if (countdown?.handle) clearTimeout(countdown.handle);
    countdowns.current.delete(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const startCountdown = useCallback(
    (id: string) => {
      const countdown = countdowns.current.get(id);
      if (!countdown || paused.current) return;
      countdown.startedAt = Date.now();
      countdown.handle = setTimeout(() => removeNotification(id), countdown.remaining);
    },
    [removeNotification],
  );

  const addNotification = useCallback((notification: Omit<UpdateNotification, "id">) => {
    const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const newNotif: UpdateNotification = { ...notification, id };
    setNotifications((prev) => [...prev, newNotif]);

    // Plain messages go after 5 seconds. Updates, toasts that can't be dismissed, and toasts with a button stay until
    // closed: a button that disappears on its own can't be reached in time by keyboard or screen reader.
    if (notification.type !== "update" && notification.dismissible !== false && !notification.action) {
      countdowns.current.set(id, { remaining: AUTO_DISMISS_MS, startedAt: Date.now(), handle: null });
      startCountdown(id);
    }

    return id;
  }, [startCountdown]);

  const pauseAutoDismiss = useCallback(
    (pause: boolean) => {
      if (paused.current === pause) return;
      paused.current = pause;
      for (const [id, countdown] of [...countdowns.current]) {
        if (pause) {
          if (countdown.handle) clearTimeout(countdown.handle);
          // Replace the entry rather than change it in place (the React Compiler's rule for values read in a loop).
          countdowns.current.set(id, { ...countdown, handle: null, remaining: Math.max(1000, countdown.remaining - (Date.now() - countdown.startedAt)) });
        } else {
          startCountdown(id);
        }
      }
    },
    [startCountdown],
  );

  const clearAll = useCallback(() => {
    for (const countdown of countdowns.current.values()) if (countdown.handle) clearTimeout(countdown.handle);
    countdowns.current.clear();
    setNotifications([]);
  }, []);

  useEffect(() => {
    const pending = countdowns.current;
    return () => {
      for (const countdown of pending.values()) if (countdown.handle) clearTimeout(countdown.handle);
    };
  }, []);

  return (
    <GlobalNotificationContext.Provider
      value={{
        updateState,
        setUpdateState,
        notifications,
        addNotification,
        removeNotification,
        clearAll,
        pauseAutoDismiss,
      }}
    >
      {children}
    </GlobalNotificationContext.Provider>
  );
}

export function useGlobalNotifications() {
  const context = useContext(GlobalNotificationContext);
  if (!context) {
    throw new Error("useGlobalNotifications must be used within GlobalNotificationProvider");
  }
  return context;
}
