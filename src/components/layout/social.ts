import { SITE } from "@/config/site";
import type { GlyphName } from "@/components/ui/icons/Icon";

type SocialKey = keyof typeof SITE.social;

const SOCIAL: Array<{
  key: SocialKey;
  icon: GlyphName;
  label: string;
  href: (v: string) => string;
}> = [
  { key: "youtube", icon: "youtube-play", label: "Towncrier on YouTube", href: (v) => v },
  { key: "instagram", icon: "instagram", label: "Towncrier on Instagram", href: (v) => v },
  { key: "facebook", icon: "facebook", label: "Towncrier on Facebook", href: (v) => v },
  { key: "linkedin", icon: "linkedin", label: "Towncrier on LinkedIn", href: (v) => v },
  { key: "x", icon: "x-twitter", label: "Towncrier on X", href: (v) => `https://x.com/${v}` },
];

/** Only the profiles the editors configured (US7 scenario 3). */
export function configuredSocials() {
  return SOCIAL.filter((s) => SITE.social[s.key]).map((s) => ({
    ...s,
    url: s.href(SITE.social[s.key] as string),
  }));
}
