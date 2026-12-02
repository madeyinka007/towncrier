import type { Metadata } from "next";
import { Container } from "@/components/layout/Container";
import { buildPageMetadata } from "@/lib/seo/metadata";
import PrivacyContent from "./content.mdx";

/** Static, version-controlled privacy policy (constitution §7.5). Update it with any new cookie or stored field. */
export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy",
  description:
    "What Towncrier stores when you read, like, comment or subscribe — cookies, retention periods and how to request deletion.",
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
  return (
    <Container className="py-30">
      <div className="article-content mx-auto max-w-content type-body-lg text-body lg:w-2/3">
        <PrivacyContent />
      </div>
    </Container>
  );
}
