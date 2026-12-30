export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { ResetPasswordClient } from "@/components/auth/reset-password-client";
import { AuthHero } from "@/components/auth/auth-showcase";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Use the reset token from your email to set a new Nexus Forge Gaming password.",
};

export default async function ResetPasswordPage({ searchParams }: any) {
  const token = (await searchParams)?.token ?? "";

  return (
    <AuthPageShell
      hero={
        <AuthHero calm title="Back into" accent="the forge" note="A new password signs your account out on every device.">
          The link in your email fills in the reset token for you. Choose a new password of at least 8 characters.
        </AuthHero>
      }
    >
      <ResetPasswordClient token={token} />
    </AuthPageShell>
  );
}
