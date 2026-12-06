import Link from "next/link";
import type { ReactNode } from "react";
import { SITE } from "@/config/site";
import type { PostSummary } from "@/server/queries/posts";
import { Icon } from "@/components/ui/icons/Icon";
import { formatLongDate, toIsoString } from "@/lib/dates";
import { Container } from "./Container";
import { Logo } from "./Logo";
import { configuredSocials } from "./social";

const legalLink = "inline-flex min-h-touch items-center hover:text-accent";

/**
 * Three columns over a pale band (feature 002 design, FR-003): about text with social icons,
 * the three most recent stories, the newsletter signup; then the copyright with Privacy, Terms
 * and Cookies links and the consent "Cookie settings" control.
 */
export function Footer({
  recent,
  cookieSettings,
  newsletter,
}: {
  recent: PostSummary[];
  cookieSettings?: ReactNode;
  newsletter?: ReactNode;
}) {
  const socials = configuredSocials();
  return (
    <footer className="mt-40 border-t border-border-nav">
      <Container>
        <div className="grid gap-40 py-40 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-16">
            <Logo size="footer" />
            <p className="type-body m-0 text-body">{SITE.about}</p>
            {socials.length ? (
              <ul className="m-0 flex list-none gap-8 p-0">
                {socials.map((s) => (
                  <li key={s.key}>
                    <a
                      href={s.url}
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
          {recent.length ? (
            <div>
              <h2 className="type-section-title m-0 mb-14 text-heading">Recent news</h2>
              <ul className="m-0 flex list-none flex-col gap-20 p-0">
                {recent.map((post) => (
                  <li key={post.id} className="flex flex-col gap-6">
                    <Link
                      href={`/article/${post.slug}`}
                      className="type-post-title-md text-heading hover:text-accent"
                    >
                      {post.title}
                    </Link>
                    {post.publishedAt ? (
                      <span className="type-meta inline-flex items-center gap-2 text-meta">
                        <Icon name="clock-o" className="text-accent" />
                        <time dateTime={toIsoString(post.publishedAt)}>
                          {formatLongDate(post.publishedAt)}
                        </time>
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div>{newsletter}</div>
        </div>
      </Container>
      <div className="border-t border-border-nav bg-surface-soft">
        <Container className="type-small flex flex-col gap-6 py-12 text-body md:flex-row md:items-center md:justify-between">
          <span>
            © {new Date().getUTCFullYear()} {SITE.name}. All rights reserved.
          </span>
          <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-20">
            <Link href="/privacy-policy" className={legalLink}>
              Privacy
            </Link>
            <Link href={SITE.termsPath} className={legalLink}>
              Terms
            </Link>
            <Link href="/privacy-policy#cookies" className={legalLink}>
              Cookies
            </Link>
            {cookieSettings}
          </nav>
        </Container>
      </div>
    </footer>
  );
}
