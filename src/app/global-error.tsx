"use client"; // Replaces the root layout when it fails, so it must render its own <html>.

import "@/styles/globals.css";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main
          id="main"
          className="flex min-h-screen flex-col items-center justify-center gap-20 p-24 text-center"
        >
          <h1 className="type-hero-title m-0 text-heading">Something Went Wrong</h1>
          <p className="type-body-lg m-0 text-body">Please try again in a moment.</p>
          <button
            type="button"
            onClick={() => reset()}
            className="type-button inline-flex h-button cursor-pointer items-center border-0 bg-accent px-20 text-on-accent hover:shadow-press"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
