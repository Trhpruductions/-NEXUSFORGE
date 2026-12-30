"use client";

import { X, AlertCircle, CheckCircle, Info } from "lucide-react";
import { useEffect, useState } from "react";
import { useGlobalNotifications } from "@/context/global-notifications";
import { Button } from "@/components/ui/button";

export function GlobalNotificationCenter() {
  const { updateState, notifications, removeNotification, pauseAutoDismiss } = useGlobalNotifications();
  const [desktopUpdateBannerActive, setDesktopUpdateBannerActive] = useState(false);
  // Toasts wait while the pointer is over them or focus is inside them (see pauseAutoDismiss).
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    pauseAutoDismiss(hovered || focused);
  }, [hovered, focused, pauseAutoDismiss]);
  // The toast under the pointer can be dismissed, and then no mouseleave ever comes.
  useEffect(() => {
    if (!notifications.length) setHovered(false);
  }, [notifications.length]);

  useEffect(() => {
    const bridge = (window as { nexusforgeDesktop?: { runtime?: string } }).nexusforgeDesktop;
    setDesktopUpdateBannerActive(Boolean(bridge?.runtime === "electron"));
  }, []);

  const getIcon = (type: string) => {
    switch (type) {
      case "error":
        return <AlertCircle size={18} className="text-rose-300" aria-hidden="true" />;
      case "success":
        return <CheckCircle size={18} className="text-amber-400" aria-hidden="true" />;
      case "update":
        return <AlertCircle size={18} className="text-amber-400" aria-hidden="true" />;
      default:
        return <Info size={18} className="text-amber-300" aria-hidden="true" />;
    }
  };

  const getColors = (type: string) => {
    switch (type) {
      case "error":
        return "nf-shell-toast-error text-rose-100";
      case "success":
        return "nf-shell-toast-accent text-amber-100";
      case "update":
        return "nf-shell-toast-accent text-amber-100";
      default:
        return "text-slate-100";
    }
  };

  // The close button has to stand out from each toast's own background.
  const updateStatusMessage = (): string | null => {
    if (!updateState) return null;
    const hasActionableUpdate =
      updateState.forceRequired ||
      updateState.downloading ||
      updateState.downloaded ||
      updateState.available ||
      updateState.checking;
    if (updateState.lastError && !hasActionableUpdate) {
      return null;
    }
    if (updateState.lastError) return updateState.lastError;
    if (updateState.forceRequired && updateState.downloaded) {
      return `Required update ${updateState.latestVersion ?? ""} downloaded. Installing now.`;
    }
    if (updateState.downloading) {
      const pct =
        typeof updateState.downloadPercent === "number" && updateState.downloadPercent > 0
          ? ` (${updateState.downloadPercent}%)`
          : "";
      const required = updateState.forceRequired ? "Required " : "";
      return `${required}downloading update ${updateState.latestVersion ?? ""}${pct}...`;
    }
    if (updateState.downloaded) return `Update ${updateState.latestVersion ?? ""} downloaded. Restart to install.`;
    if (updateState.available && updateState.forceRequired) return `Required update available: ${updateState.latestVersion ?? ""}`;
    if (updateState.available) return `Update available: ${updateState.latestVersion ?? ""}`;
    return null;
  };

  const updateMessage = updateStatusMessage();

  return (
    // A named region, so screen reader users can find the toasts; each toast is its own live region (below).
    <div
      role="region"
      aria-label="Notifications"
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      className="pointer-events-none fixed right-4 top-24 z-[120] flex max-h-screen w-[min(90vw,420px)] flex-col gap-2 overflow-y-auto"
    >
      {updateMessage && !desktopUpdateBannerActive && (
        <div role="status" className={`nf-shell-toast nf-pop pointer-events-auto rounded-[20px] border p-3 ${getColors("update")}`}>
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="mt-0.5 flex-shrink-0 text-amber-500" />
            <div className="flex-1">
              <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Desktop Update Center</p>
              <p className="mt-1 text-sm font-medium">{updateMessage}</p>
            </div>
            <button
              onClick={() => {
                // Update will clear from updateState
              }}
              aria-label="Dismiss update notification"
              className="flex-shrink-0 text-slate-400 hover:text-slate-300"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {notifications.map((notification) => (
        <div
          key={notification.id}
          // Errors interrupt; everything else waits for the screen reader to finish what it is saying.
          role={notification.type === "error" ? "alert" : "status"}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className={`nf-shell-toast nf-pop pointer-events-auto rounded-[20px] border p-3 ${getColors(notification.type)}`}
        >
          <div className="flex items-start gap-3">
            {getIcon(notification.type)}
            <div className="flex-1">
              <p className="text-sm font-medium">{notification.message}</p>
              {notification.action && (
                <Button
                  onClick={() => {
                    notification.action!.callback();
                    removeNotification(notification.id);
                  }}
                  variant="ghost"
                  className="mt-2 h-7 px-2 text-xs"
                >
                  {notification.action.label}
                </Button>
              )}
            </div>
            {notification.dismissible !== false && (
              <button
                type="button"
                onClick={() => removeNotification(notification.id)}
                aria-label="Dismiss notification"
                className="flex-shrink-0 text-slate-300 hover:text-white"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
