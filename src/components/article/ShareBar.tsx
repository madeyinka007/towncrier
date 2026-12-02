import { Icon, type GlyphName } from "@/components/ui/icons/Icon";
import { ShareActions } from "./ShareActions";
import { shareUrl } from "./share-url";

/**
 * Plain share-intent links, no third-party scripts (constitution §8.2). Shared URLs are the
 * canonical URL with utm_source/utm_medium=social. Copy-link and native share are a client island.
 */
export function shareTargets(canonical: string, title: string) {
  const enc = encodeURIComponent;
  return [
    {
      method: "facebook",
      label: "Share on Facebook",
      icon: "facebook",
      tone: "bg-social-facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${enc(shareUrl(canonical, "facebook"))}`,
    },
    {
      method: "x",
      label: "Share on X",
      icon: "x-twitter",
      tone: "bg-social-x",
      href: `https://x.com/intent/post?url=${enc(shareUrl(canonical, "x"))}&text=${enc(title)}`,
    },
    {
      method: "linkedin",
      label: "Share on LinkedIn",
      icon: "linkedin",
      tone: "bg-social-linkedin",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(shareUrl(canonical, "linkedin"))}`,
    },
    {
      method: "whatsapp",
      label: "Share on WhatsApp",
      icon: "whatsapp",
      tone: "bg-ink-dark",
      href: `https://wa.me/?text=${enc(`${title} ${shareUrl(canonical, "whatsapp")}`)}`,
    },
    {
      method: "email",
      label: "Share by email",
      icon: "envelope",
      tone: "bg-ink-dark-2",
      href: `mailto:?subject=${enc(title)}&body=${enc(shareUrl(canonical, "email"))}`,
    },
  ] as const satisfies ReadonlyArray<{
    method: string;
    label: string;
    icon: GlyphName;
    tone: string;
    href: string;
  }>;
}

export function ShareBar({
  canonical,
  title,
  slug,
}: {
  canonical: string;
  title: string;
  slug: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-6" aria-label="Share this article" role="group">
      <ShareActions slug={slug} canonical={canonical} title={title}>
        {shareTargets(canonical, title).map((t) => (
          <a
            key={t.method}
            href={t.href}
            data-share={t.method}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex size-share min-h-touch min-w-touch items-center justify-center text-on-dark transition-shadow duration-base hover:shadow-press ${t.tone}`}
          >
            <Icon name={t.icon} label={t.label} />
          </a>
        ))}
      </ShareActions>
    </div>
  );
}
