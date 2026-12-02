import Link from "next/link";
import type { NavCategory } from "@/server/queries/categories";
import { Icon } from "@/components/ui/icons/Icon";
import { Container } from "./Container";
import { Logo } from "./Logo";
import { MobileNav } from "./MobileNav";

/**
 * Two-row masthead (Locapitol Header): centred logo, then the uppercase menu bar between the
 * mobile menu trigger and search. Login and social glyphs from the reference are out of scope.
 */
export function Header({ categories }: { categories: NavCategory[] }) {
  return (
    <header className="bg-surface">
      <Container>
        <div className="flex h-masthead items-center justify-center">
          <Logo />
        </div>
        <nav
          aria-label="Primary"
          className="flex h-navbar items-center justify-between border-y border-border-nav"
        >
          <div className="flex w-touch justify-start lg:invisible">
            <MobileNav categories={categories} />
          </div>
          <ul className="m-0 hidden list-none gap-22 p-0 lg:flex">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/category/${category.slug}`}
                  className="type-menu text-meta transition-colors duration-base hover:text-heading"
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
        </nav>
      </Container>
    </header>
  );
}
