export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { VerifyEmailClient } from "@/components/auth/verify-email-client";
import { AuthHero } from "@/components/auth/auth-showcase";

export const metadata: Metadata = {
  title: "Verify email",
  description: "Confirm the email address on your Nexus Forge Gaming account.",
};

export default async function VerifyEmailPage({ searchParams }: any) {
  const token = (await searchParams)?.token ?? "";

  return (
    <AuthPageShell
      hero={
        <AuthHero calm title="Confirm your" accent="email" note="Confirming the address proves the account belongs to you.">
          We check the link from your email on this page. Then sign in and carry on.
        </AuthHero>
      }
    >
      <VerifyEmailClient token={token} />
    </AuthPageShell>
  );
}
