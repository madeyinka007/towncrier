import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/layout/Container";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const tab = "type-menu text-meta hover:text-heading";

/** Account area (contracts/routes.md): private, never indexed, never cached (FR-026). */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <Container className="py-30">
      <nav aria-label="Account" className="mb-30 flex gap-22 border-b border-border-nav">
        <Link href="/account" className={tab}>
          Account
        </Link>
        <Link href="/account/saved" className={tab}>
          Saved
        </Link>
        <Link href="/account/following" className={tab}>
          Following
        </Link>
      </nav>
      {children}
    </Container>
  );
}
