import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Server invite",
  description: "You've been invited to a server on Nexus Forge Gaming. See what it is, then join with a free account.",
};

export default function InviteLayout({ children }: { children: ReactNode }) {
  return children;
}
