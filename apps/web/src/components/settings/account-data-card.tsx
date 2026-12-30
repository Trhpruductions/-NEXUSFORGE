"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Download, Loader2, Trash2 } from "lucide-react";
import { downloadAccountData, getApiErrorMessage, getDeletionStatus, requestAccountDeletion, type IdentityCheck } from "@/lib/api";
import { useAuthStore, useQueryScope } from "@/store/auth-store";

const inputClass =
  "h-10 w-full rounded-xl border border-white/10 px-3 text-sm text-slate-100 placeholder:text-slate-400 outline-none nf-input nf-set-input";
const ghostBtn =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-200 transition hover:border-amber-400/50 disabled:cursor-not-allowed disabled:opacity-50";
const dangerBtn =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-950/40 px-3 text-xs font-semibold uppercase tracking-[0.14em] text-rose-100 transition hover:bg-rose-900/50 disabled:cursor-not-allowed disabled:opacity-50";

/** The server asks for the authenticator code only when app-based two-factor is on. */
function needsCode(error: unknown, body?: { needsCode?: boolean }) {
  return Boolean(body?.needsCode ?? (error as { response?: { data?: { needsCode?: boolean } } }).response?.data?.needsCode);
}

/** Password (and authenticator code, when asked) for the two actions a stolen session must not be able to take. */
function IdentityFields({ value, onChange, showCode }: { value: IdentityCheck; onChange: (next: IdentityCheck) => void; showCode: boolean }) {
  const id = useId();
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block text-xs text-slate-300" htmlFor={`${id}-password`}>
        <span className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-slate-400">Password</span>
        <input id={`${id}-password`} type="password" autoComplete="current-password" className={inputClass} value={value.password} onChange={(event) => onChange({ ...value, password: event.target.value })} />
      </label>
      {showCode ? (
        <label className="block text-xs text-slate-300" htmlFor={`${id}-code`}>
          <span className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-slate-400">Authenticator code</span>
          <input id={`${id}-code`} inputMode="numeric" autoComplete="one-time-code" className={inputClass} value={value.code ?? ""} onChange={(event) => onChange({ ...value, code: event.target.value })} placeholder="123456 or a recovery code" />
        </label>
      ) : null}
    </div>
  );
}

/** "Download my data" and "Delete my account", at the bottom of Settings > Account. */
export function AccountDataCard() {
  const { accessToken, csrfToken, clearSession } = useAuthStore();
  const queryScope = useQueryScope();
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportIdentity, setExportIdentity] = useState<IdentityCheck>({ password: "" });
  const [exportCode, setExportCode] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteIdentity, setDeleteIdentity] = useState<IdentityCheck>({ password: "" });
  const [deleteCode, setDeleteCode] = useState(false);
  const [understood, setUnderstood] = useState(false);

  const statusQuery = useQuery({
    queryKey: ["account-deletion", queryScope],
    queryFn: () => getDeletionStatus(accessToken!),
    enabled: Boolean(accessToken && deleteOpen),
  });

  const exportMutation = useMutation({
    mutationFn: () => downloadAccountData(accessToken!, csrfToken!, exportIdentity),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setNotice({ tone: "ok", text: `Downloaded ${filename}.` });
      setExportOpen(false);
      setExportIdentity({ password: "" });
    },
    onError: async (error) => {
      // The body of a failed blob request is a Blob too; read the server's message out of it.
      const data = (error as { response?: { data?: unknown } }).response?.data;
      if (data instanceof Blob) {
        try {
          const parsed = JSON.parse(await data.text()) as { error?: string; needsCode?: boolean };
          if (needsCode(error, parsed)) setExportCode(true);
          setNotice({ tone: "error", text: parsed.error ?? "Couldn't download your data." });
          return;
        } catch {
          // fall through
        }
      }
      setNotice({ tone: "error", text: getApiErrorMessage(error) });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => requestAccountDeletion(accessToken!, csrfToken!, deleteIdentity),
    onSuccess: () => {
      clearSession();
      window.location.href = "/login?deletion=scheduled";
    },
    onError: (error) => {
      if (needsCode(error)) setDeleteCode(true);
      setNotice({ tone: "error", text: getApiErrorMessage(error) });
      void statusQuery.refetch();
    },
  });

  const blockers = statusQuery.data?.blockers ?? [];
  const graceDays = statusQuery.data?.graceDays ?? 14;

  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0d1119] p-4 nf-set-panel">
      <div>
        <p className="mb-1 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
          <Download className="h-3.5 w-3.5" aria-hidden /> Your data
        </p>
        <p className="mb-3 text-xs text-slate-400">
          Download a copy of what Nexus Forge Gaming holds for your account: profile, settings, servers, friends, messages, DMs, posts, reactions, coins, events, support tickets, billing records, age-check status, reports you filed, policy acceptances and more. Uploaded files are listed as links. Passwords and security tokens are never included.
        </p>
        {!exportOpen ? (
          <button type="button" className={ghostBtn} onClick={() => setExportOpen(true)}>
            <Download className="h-3.5 w-3.5" aria-hidden /> Download my data
          </button>
        ) : (
          <form
            className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3"
            onSubmit={(event) => {
              event.preventDefault();
              exportMutation.mutate();
            }}
          >
            <p className="text-xs text-slate-300">Your data includes your private messages, so confirm it&apos;s you first.</p>
            <IdentityFields value={exportIdentity} onChange={setExportIdentity} showCode={exportCode} />
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={ghostBtn} disabled={!exportIdentity.password || exportMutation.isPending}>
                {exportMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Download className="h-3.5 w-3.5" aria-hidden />} Download
              </button>
              <button
                type="button"
                className={ghostBtn}
                onClick={() => {
                  setExportOpen(false);
                  setExportIdentity({ password: "" });
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {notice ? (
        <p className={notice.tone === "ok" ? "rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-100" : "rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-100"} role={notice.tone === "ok" ? "status" : "alert"}>
          {notice.text}
        </p>
      ) : null}

      <div className="border-t border-white/5 pt-4">
        <p className="mb-1 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-300">
          <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete account
        </p>
        {!deleteOpen ? (
          <>
            <p className="mb-3 text-xs text-slate-400">Permanently delete your account. You get {graceDays} days to change your mind.</p>
            <button type="button" className={dangerBtn} onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete my account
            </button>
          </>
        ) : statusQuery.isLoading ? (
          <p className="flex items-center gap-2 text-xs text-slate-400"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking your account...</p>
        ) : blockers.length ? (
          <div className="space-y-3">
            {blockers.map((blocker) => (
              <div key={blocker.kind} className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-100">
                <p className="mb-2 flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {blocker.message}</p>
                <ul className="space-y-1">
                  {blocker.items.map((item) => (
                    <li key={item.id}>
                      {blocker.kind === "forges" ? (
                        <Link href={`/app/chat?forge=${item.id}&manage=danger`} className="text-amber-200 underline-offset-2 hover:underline">{item.name}</Link>
                      ) : blocker.kind === "bots" ? (
                        <Link href="/developer" className="text-amber-200 underline-offset-2 hover:underline">{item.name}</Link>
                      ) : (
                        <Link href="/app/settings?section=billing" className="text-amber-200 underline-offset-2 hover:underline">{item.name} subscription</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <button type="button" className={ghostBtn} onClick={() => void statusQuery.refetch()}>Check again</button>
          </div>
        ) : (
          <form
            className="space-y-3 rounded-xl border border-rose-500/30 bg-rose-950/20 p-3 nf-set-danger"
            onSubmit={(event) => {
              event.preventDefault();
              deleteMutation.mutate();
            }}
          >
            <ul className="list-disc space-y-1 pl-4 text-xs text-rose-100/90">
              <li>You&apos;ll be signed out on every device straight away.</li>
              <li>Sign back in within {graceDays} days and choose &quot;Keep my account&quot; to cancel.</li>
              <li>After that your profile, profile pictures, friends, posts, settings, notifications and sign-in details are erased for good, and your payment customer record at Stripe is deleted.</li>
              <li>Messages you sent in servers and DMs, and the files attached to them, stay in those conversations, shown as from &quot;Deleted user&quot;. Delete any you want gone before you go.</li>
              <li>Moderation reports and server audit logs keep their records, but your name is replaced with &quot;Deleted user&quot;. Billing records are kept for accounting.</li>
              <li>Backups keep a copy for up to 14 more days.</li>
              <li>Coins, cosmetics and any purchases are lost. Consider downloading your data first.</li>
            </ul>
            <IdentityFields value={deleteIdentity} onChange={setDeleteIdentity} showCode={deleteCode} />
            <label className="flex items-start gap-2 text-xs text-slate-300">
              <input type="checkbox" className="mt-0.5" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} />
              I understand this can&apos;t be undone after {graceDays} days.
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={dangerBtn} disabled={!deleteIdentity.password || !understood || deleteMutation.isPending}>
                {deleteMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />} Delete my account
              </button>
              <button
                type="button"
                className={ghostBtn}
                onClick={() => {
                  setDeleteOpen(false);
                  setDeleteIdentity({ password: "" });
                  setUnderstood(false);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
