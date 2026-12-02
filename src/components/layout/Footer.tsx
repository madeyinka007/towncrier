import Link from "next/link";
import type { ReactNode } from "react";
import { SITE } from "@/config/site";
import type { NavCategory } from "@/server/queries/categories";
import { Icon, type GlyphName } from "@/components/ui/icons/Icon";
import { Container } from "./Container";
import { Logo } from "./Logo";

const SOCIAL: Array<{
  key: keyof typeof SITE.social;
  icon: GlyphName;
  label: string;
  href: (v: string) => string;
}> = [
  { key: "x", icon: "x-twitter", label: "Towncrier on X", href: (v) => `https://x.com/${v}` },
  { key: "facebook", icon: "facebook", label: "Towncrier on Facebook", href: (v) => v },
  { key: "linkedin", icon: "linkedin", label: "Towncrier on LinkedIn", href: (v) => v },
];

/**
 * Three columns over a pale copyright band (Locapitol Footer). `cookieSettings` is the slot for
 * the consent "Cookie settings" control; `newsletter` for the stacked newsletter form.
 */
export function Footer({
  categories,
  cookieSettings,
  newsletter,
}: {
  categories: NavCategory[];
  cookieSettings?: ReactNode;
  newsletter?: ReactNode;
}) {
  const socials = SOCIAL.filter((s) => SITE.social[s.key]);
  return (
    <footer className="mt-40 border-t border-border-light">
      <Container>
        <div className="grid gap-30 py-30 md:grid-cols-3 md:gap-40">
          <div>
            <Logo size="footer" />
            <p className="type-small my-14 text-body">{SITE.description}</p>
            {socials.length ? (
              <ul className="m-0 flex list-none gap-8 p-0">
                {socials.map((s) => (
                  <li key={s.key}>
                    <a
                      href={s.href(SITE.social[s.key] as string)}
                      rel="noopener noreferrer"
                      className="inline-flex size-touch items-center justify-center rounded-circle bg-surface-hover text-heading transition-colors duration-base hover:bg-accent hover:text-on-accent"
                    >
                      <Icon name={s.icon} label={s.label} />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div>
            <h2 className="type-section-title m-0 mb-14 text-heading">Sections</h2>
            <ul className="m-0 grid list-none grid-cols-2 gap-x-20 p-0">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/category/${category.slug}`}
                    className="type-body inline-flex min-h-touch items-center text-body hover:text-accent"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>{newsletter}</div>
        </div>
      </Container>
      <div className="bg-surface-soft">
        <Container className="type-small flex flex-col gap-6 py-12 text-body md:flex-row md:items-center md:justify-between">
          <span>
            © {new Date().getUTCFullYear()} {SITE.name}
          </span>
          <nav aria-label="Legal" className="flex items-center gap-16">
            <Link
              href="/privacy-policy"
              className="inline-flex min-h-touch items-center hover:underline"
            >
              Privacy Policy
            </Link>
            {cookieSettings}
          </nav>
        </Container>
      </div>
    </footer>
  );
}
