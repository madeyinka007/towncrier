import type { Metadata } from "next";
import { Container } from "@/components/layout/Container";
import { SITE } from "@/config/site";
import { buildPageMetadata } from "@/lib/seo/metadata";
import TermsContent from "./content.mdx";

/**
 * Terms of Use (feature 002 FR-003, research.md R-33). Ships with placeholder text: the notice
 * below shows while `SITE.termsDraft` is true, and the production deploy refuses to run until
 * the site owner's reviewed terms replace it (scripts/ci/check-launch.sh).
 */
export const metadata: Metadata = buildPageMetadata({
  title: "Terms of Use",
  description: "The terms for reading Towncrier, sending tips and using a reader account.",
  path: SITE.termsPath,
});

export default function TermsPage() {
  return (
    <Container className="py-30">
      <div className="mx-auto lg:w-2/3">
        {SITE.termsDraft ? (
          <p
            role="note"
            className="type-body m-0 mb-30 border border-accent-border bg-surface-soft px-20 py-16 text-heading"
          >
            <strong>Draft — placeholder terms.</strong> These terms are a placeholder while the
            final text is reviewed. They will be replaced before launch.
          </p>
        ) : null}
        <div className="article-content type-body-lg text-body">
          <TermsContent />
        </div>
      </div>
    </Container>
  );
}
