"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { z } from "@/lib/zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Loader2 } from "lucide-react";
import { AuthFormCard } from "@/components/auth/auth-form-card";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { AuthError, AuthField, authPrimaryButtonClass } from "@/components/auth/auth-field";
import { AuthHero } from "@/components/auth/auth-showcase";
import { getApiErrorMessage, getDeliveryOptions, login, resendTwoFactorLogin, verifyTwoFactorLogin } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";
import { safeRedirectPath } from "@/lib/safe-redirect";

const schema = z.object({
  // An email, or a phone number that's been verified on the account.
  email: z
    .string()
    .trim()
    .refine((value) => (value.includes("@") ? z.string().email().safeParse(value).success : value.replace(/\D/g, "").length >= 7), "Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type LoginForm = z.infer<typeof schema>;

const sanitizeRedirectTarget = safeRedirectPath;

export default function LoginPage() {
  const router = useRouter();
  // Phone sign-in is only offered where text messages are set up (numbers are verified by text).
  const delivery = useQuery({ queryKey: ["delivery-options"], queryFn: getDeliveryOptions, staleTime: 5 * 60_000, retry: false });
  const smsAvailable = delivery.data?.sms === true;
  const [serverError, setServerError] = useState<string | null>(null);
  const [redirectTarget, setRedirectTarget] = useState<string | null>(null);
  const [deletionScheduled, setDeletionScheduled] = useState(false);
  // Set when the app sent the visitor here because their session expired or was revoked.
  const [sessionEnded, setSessionEnded] = useState(false);
  const [challenge, setChallenge] = useState<{ token: string; channels: string[]; devCode?: string; method?: "totp" } | null>(null);
  // Authenticator users can sign in with a one-time recovery code instead.
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const setSession = useAuthStore((state) => state.setSession);

  const finishLogin = (payload: { accessToken: string; csrfToken: string; user: { isAdmin?: boolean } & Parameters<typeof setSession>[0]["user"] }) => {
    setSession({ accessToken: payload.accessToken, csrfToken: payload.csrfToken, user: payload.user, rememberMe: true });
    router.push(redirectTarget ?? "/app");
  };

  const submitCode = async () => {
    if (!challenge || code.length !== 6) return;
    setBusy(true);
    setServerError(null);
    try {
      const payload = await verifyTwoFactorLogin({ challengeToken: challenge.token, code });
      finishLogin(payload);
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    if (!challenge) return;
    setBusy(true);
    setServerError(null);
    try {
      const result = await resendTwoFactorLogin(challenge.token);
      setChallenge({ token: result.challengeToken, channels: result.channels, devCode: result.devCode });
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = sanitizeRedirectTarget(params.get("redirect") || params.get("next"));
    setRedirectTarget(requested);
    setDeletionScheduled(params.get("deletion") === "scheduled");
    setSessionEnded(params.get("reason") === "expired");
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      const payload = await login(values);
      if ("requiresTwoFactor" in payload && payload.requiresTwoFactor) {
        setChallenge({ token: payload.challengeToken, channels: payload.channels, devCode: payload.devCode, method: payload.method });
        setCode("");
        setUseRecovery(false);
        return;
      }
      finishLogin(payload);
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  };

  return (
    <AuthPageShell
      hero={
        <AuthHero title="Welcome back" accent="to the forge">
          Sign in to pick up your forges, voice rooms and friends right where you left them.
        </AuthHero>
      }
    >
      {challenge ? (
        <AuthFormCard
          title={challenge.method === "totp" ? "Enter your app code" : "Check your codes"}
          subtitle={
            challenge.method === "totp"
              ? useRecovery
                ? "Enter one of the recovery codes you saved when you set up your authenticator app. Each works once."
                : "Open your authenticator app and enter the 6-digit code for Nexus Forge Gaming."
              : `We sent a 6-digit sign-in code. ${challenge.channels.join(" and ")}.`
          }
          eyebrow="Two-factor sign-in"
          footer={
            <button type="button" onClick={() => setChallenge(null)} className="font-semibold text-amber-200 transition hover:text-white">
              Use a different account
            </button>
          }
        >
          <div className="space-y-5">
            <AuthField
              id="login-2fa-code"
              label={useRecovery ? "Recovery code" : "6-digit code"}
              inputMode={useRecovery ? "text" : "numeric"}
              autoComplete="one-time-code"
              placeholder={useRecovery ? "abcd-2345" : "123456"}
              maxLength={useRecovery ? 9 : 6}
              value={code}
              onChange={(event) =>
                setCode(useRecovery ? event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 9) : event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") void submitCode();
              }}
            />
            {challenge.devCode ? (
              <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                Development mode: delivery is not configured, so the code is <span className="font-mono font-bold">{challenge.devCode}</span>.
              </p>
            ) : null}
            {serverError ? (
              <AuthError>{serverError}</AuthError>
            ) : null}
            <button type="button" onClick={() => void submitCode()} disabled={busy || (useRecovery ? code.replace("-", "").length !== 8 : code.length !== 6)} className={authPrimaryButtonClass}>
              {busy ? <Loader2 className="nf-auth-spin h-4 w-4" aria-hidden="true" /> : null}
              {busy ? "Checking…" : "Verify and sign in"}
              {!busy ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
            {challenge.method === "totp" ? (
              <button
                type="button"
                onClick={() => {
                  setUseRecovery((value) => !value);
                  setCode("");
                }}
                className="w-full text-center text-xs text-slate-400 transition hover:text-amber-200"
              >
                {useRecovery ? "Use my authenticator app instead" : "Lost your phone? Use a recovery code"}
              </button>
            ) : (
              <button type="button" onClick={() => void resendCode()} disabled={busy} className="w-full text-center text-xs text-slate-400 transition hover:text-amber-200">
                Resend code
              </button>
            )}
          </div>
        </AuthFormCard>
      ) : (
      <AuthFormCard
        title="Sign in"
        subtitle={smsAvailable ? "Use your email (or a phone number you've verified) and your password." : "Use your email and your password."}
        footer={
          <span>
            New here?{" "}
            <Link href="/register" className="font-semibold text-amber-200 transition hover:text-white">
              Create a free account <ArrowRight className="ml-1 inline h-3 w-3" />
            </Link>
          </span>
        }
      >
        {sessionEnded ? (
          <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100" role="status">
            Your session has ended. It may have expired, or been signed out from another device. Sign in again to continue.
          </p>
        ) : null}
        {deletionScheduled ? (
          <p className="mb-4 rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-100" role="status">
            Your account is scheduled for deletion and you&apos;ve been signed out everywhere. Changed your mind? Sign in and choose &quot;Keep my account&quot;.
          </p>
        ) : null}
        <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <AuthField
            id="login-email"
            label={smsAvailable ? "Email or phone number" : "Email"}
            type="text"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="username"
            placeholder={smsAvailable ? "you@example.com or +1 555 123 4567" : "you@example.com"}
            error={errors.email?.message}
            {...register("email")}
          />
          <AuthField
            id="login-password"
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            error={errors.password?.message}
            {...register("password")}
          />

          <div className="flex items-center justify-end">
            <Link href="/forgot-password" className="py-2 text-xs font-semibold text-slate-300 transition hover:text-amber-200">
              Forgot password?
            </Link>
          </div>

          {serverError ? (
            <AuthError>{serverError}</AuthError>
          ) : null}

          <button type="submit" disabled={isSubmitting} className={authPrimaryButtonClass}>
            {isSubmitting ? <Loader2 className="nf-auth-spin h-4 w-4" aria-hidden="true" /> : null}
            {isSubmitting ? "Signing in…" : "Sign in"}
            {!isSubmitting ? <ArrowRight className="h-4 w-4" /> : null}
          </button>
        </form>
      </AuthFormCard>
      )}
    </AuthPageShell>
  );
}
