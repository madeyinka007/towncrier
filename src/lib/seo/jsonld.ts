import { SITE } from "@/config/site";
import { absoluteUrl } from "./metadata";

/** Typed JSON-LD builders (constitution §9.3). Pure: callers pass fully-resolved values. */
export interface NewsArticleInput {
  title: string;
  description: string;
  path: string;
  imageUrl: string | null;
  publishedAt: string;
  updatedAt: string;
  authorName: string;
  /** Author page path (feature 002); the author is a `Person` with that URL. */
  authorPath: string;
  section: string;
  keywords: string[];
}

const publisher = () => ({
  "@type": "Organization",
  name: SITE.name,
  url: SITE.url,
  logo: {
    "@type": "ImageObject",
    url: absoluteUrl(SITE.logo.onLight),
    width: SITE.logo.width,
    height: SITE.logo.height,
  },
});

export function newsArticleJsonLd(input: NewsArticleInput) {
  const url = absoluteUrl(input.path);
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: input.title,
    description: input.description,
    ...(input.imageUrl ? { image: [input.imageUrl] } : {}),
    datePublished: input.publishedAt,
    dateModified: input.updatedAt,
    author: [{ "@type": "Person", name: input.authorName, url: absoluteUrl(input.authorPath) }],
    publisher: publisher(),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    articleSection: input.section,
    keywords: input.keywords.join(", "),
    inLanguage: SITE.language,
  };
}

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbJsonLd(items: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.name,
    url: SITE.url,
    inLanguage: SITE.language,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE.url}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function organizationJsonLd() {
  const sameAs = Object.values(SITE.social).filter((v): v is string => Boolean(v));
  return { "@context": "https://schema.org", ...publisher(), ...(sameAs.length ? { sameAs } : {}) };
}

/** Topic and tag pages (feature 002, contracts/routes.md § JSON-LD). */
export function collectionPageJsonLd(input: { name: string; description: string; path: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    inLanguage: SITE.language,
    isPartOf: { "@type": "WebSite", name: SITE.name, url: SITE.url },
  };
}

/** Author pages: a `ProfilePage` whose main entity is the `Person`. */
export function profilePageJsonLd(input: {
  name: string;
  path: string;
  role: string | null;
  bio: string | null;
  imageUrl: string | null;
}) {
  const url = absoluteUrl(input.path);
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    mainEntity: {
      "@type": "Person",
      name: input.name,
      url,
      ...(input.role ? { jobTitle: input.role } : {}),
      ...(input.bio ? { description: input.bio } : {}),
      ...(input.imageUrl ? { image: input.imageUrl } : {}),
      worksFor: { "@type": "Organization", name: SITE.name, url: SITE.url },
    },
  };
}
