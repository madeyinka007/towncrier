import Link from "next/link";
import type { ReactNode } from "react";
import type { NavCategory } from "@/server/queries/categories";
import { Icon } from "@/components/ui/icons/Icon";
import { cn } from "@/lib/cn";
import { Container } from "./Container";
import { Logo } from "./Logo";
import { MobileNav } from "./MobileNav";
import { configuredSocials } from "./social";

/** Which menu item is current for a path: Home on `/`, a category on its pages (FR-002). */
export function currentSection(pathname: string): string | null {
  if (pathname === "/") return "home";
  const match = /^\/category\/([^/?#]+)/.exec(pathname);
  return match?.[1] ?? null;
}

const menuLink = (current: boolean) =>
  cn(
    "type-menu transition-colors duration-base hover:text-heading",
    current ? "text-heading" : "text-meta",
  );

/**
 * Masthead (feature 002 design, FR-001/FR-002): social icons, centred logo, account slot and
 * Subscribe; then the menu bar with Home, the editor-controlled categories, the mobile drawer
 * trigger and search. `accountSlot` stays empty until reader accounts are enabled (R-19).
 */
export function Header({
  categories,
  pathname,
  accountSlot,
}: {
  categories: NavCategory[];
  pathname: string;
  accountSlot?: ReactNode;
}) {
  const section = currentSection(pathname);
  const socials = configuredSocials();
  return (
    <header className="bg-surface">
      <div className="border-b border-border-nav">
        <Container className="grid h-masthead grid-cols-[1fr_auto_1fr] items-center">
          <ul className="m-0 hidden list-none gap-2 p-0 md:flex">
            {socials.map((s) => (
              <li key={s.key}>
                <a
                  href={s.url}
                  rel="noopener noreferrer"
                  className="inline-flex size-touch items-center justify-center text-heading hover:text-accent"
                >
                  <Icon name={s.icon} label={s.label} />
                </a>
              </li>
            ))}
          </ul>
          <Logo className="col-start-2 justify-self-center" />
          <div className="col-start-3 flex items-center justify-end gap-16">
            {accountSlot}
            <a
              href="#subscribe"
              className="type-button inline-flex h-button items-center bg-accent px-16 text-on-accent transition-shadow duration-base hover:shadow-press"
            >
              Subscribe
            </a>
          </div>
        </Container>
      </div>
      <nav aria-label="Primary" className="border-b border-border-nav">
        <Container className="flex h-navbar items-center justify-between">
          <div className="flex w-touch justify-start lg:hidden">
            <MobileNav categories={categories} />
          </div>
          <ul className="m-0 hidden list-none gap-22 p-0 lg:flex">
            <li>
              <Link
                href="/"
                aria-current={section === "home" ? "page" : undefined}
                className={menuLink(section === "home")}
              >
                Home
              </Link>
            </li>
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/category/${category.slug}`}
                  aria-current={section === category.slug ? "page" : undefined}
                  className={menuLink(section === category.slug)}
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex w-touch justify-end">
            <Link
              href="/search"
              className="inline-flex size-touch items-center justify-center text-heading"
            >
              <Icon name="search" label="Search" />
            </Link>
          </div>
        </Container>
      </nav>
    </header>
  );
}
