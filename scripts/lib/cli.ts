/**
 * Shared operator-CLI helpers (contracts/operator-cli.md). Scripts and the services they call use
 * only UNCACHED query functions — `"use cache"` functions run only inside Next.js (research R-16).
 */
import { parseArgs, type ParseArgsConfig } from "node:util";
import { pool } from "../../src/server/db/client";

export type Options = NonNullable<ParseArgsConfig["options"]>;

export function parseCli<T extends Options>(options: T, usage: string) {
  try {
    return parseArgs({ options, allowPositionals: true, strict: true });
  } catch (error) {
    fail(`${error instanceof Error ? error.message : String(error)}\n\nUsage: ${usage}`);
  }
}

export function fail(message: string): never {
  console.error(`✖ ${message}`);
  process.exitCode = 1;
  throw new CliExit();
}

export class CliExit extends Error {}

export function summary(title: string, lines: Array<string | [string, unknown]>): void {
  console.log(`\n${title}`);
  for (const line of lines) {
    if (typeof line === "string") console.log(`  ${line}`);
    else console.log(`  ${line[0].padEnd(18)} ${String(line[1])}`);
  }
}

/** Runs a script body, closes the pool, and maps errors to a non-zero exit with no stack noise. */
export async function run(main: () => Promise<void>): Promise<void> {
  try {
    await main();
  } catch (error) {
    if (!(error instanceof CliExit)) {
      const { describeError } = await import("./outcome");
      console.error(`✖ ${describeError(error)}`);
      process.exitCode = 1;
    }
  } finally {
    await pool.end();
  }
}

/** Parses an ISO-8601 datetime option or fails with a clear message. */
export function parseWhen(value: string | undefined): Date | undefined {
  if (value === undefined) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || !/^\d{4}-\d{2}-\d{2}T/.test(value)) {
    fail(`--at must be an ISO-8601 datetime, e.g. 2027-01-15T09:00:00Z (got "${value}").`);
  }
  return date;
}

export function requirePositional(positionals: string[], name: string, usage: string): string {
  const value = positionals[0];
  if (!value) fail(`Missing <${name}>.\n\nUsage: ${usage}`);
  return value;
}
