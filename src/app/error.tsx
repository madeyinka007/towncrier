"use client"; // Error boundaries must be Client Components (they receive `reset`).

import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/Button";

/** Branded error boundary: never shows the error message or stack (constitution §4.4). */
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Container className="py-40">
      <div
        role="alert"
        className="mx-auto flex max-w-content flex-col items-center gap-20 text-center"
      >
        <h1 className="type-hero-title m-0 text-heading">Something Went Wrong</h1>
        <p className="type-body-lg m-0 text-body">
          We couldn&apos;t load this page. Please try again in a moment.
        </p>
        <Button onClick={() => reset()}>Try again</Button>
      </div>
    </Container>
  );
}
