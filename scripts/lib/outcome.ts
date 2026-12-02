import type { Outcome } from "../../src/server/services/publishing";
import { revalidateTags } from "./revalidate";
import { summary } from "./cli";

/** Prints an operation's summary and revalidates its cache tags (contracts/operator-cli.md). */
export async function report(title: string, outcome: Outcome | Outcome[]): Promise<void> {
  const list = Array.isArray(outcome) ? outcome : [outcome];
  summary(
    title,
    list.flatMap((o) => o.summary),
  );
  await revalidateTags(list.flatMap((o) => o.tags));
}

export function describeError(error: unknown): string {
  if (error instanceof Error && "fieldErrors" in error) {
    const fields = (error as Error & { fieldErrors: Record<string, string> }).fieldErrors;
    const detail = Object.entries(fields)
      .map(([k, v]) => `  - ${k}: ${v}`)
      .join("\n");
    return `${error.message}${detail ? `\n${detail}` : ""}`;
  }
  return error instanceof Error ? error.message : String(error);
}
