import "server-only";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { logger } from "@/lib/logger";
import type { ChangeContext } from "@/server/services/changes";
import {
  ConflictError,
  NotFoundError,
  StaleError,
  ValidationError,
} from "@/server/services/errors";
import { beginManageAction, type ActionState } from "./guard";

/**
 * The common steps of every /manage Server Action (feature 003 contracts/server-actions.md):
 * guard → origin → rate limit → the action's own validation and service call → updateTag for
 * each affected cache tag → redirect. Errors become an ActionState that keeps the typed values.
 */

/** Text fields of a submitted form (files are never echoed back). */
export function formValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value !== "string" || key.startsWith("$ACTION")) continue;
    // Repeated fields (checkbox lists) keep every value, one per line.
    values[key] = key in values ? `${values[key]}\n${value}` : value;
  }
  return values;
}

export const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
};

/** `version` is the ISO updated_at the form was loaded with; an invalid one is treated as stale. */
export function versionOf(form: FormData): Date | undefined {
  const raw = text(form, "version");
  if (!raw) return undefined;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

/** A non-empty uploaded file in the form, as bytes, or null. */
export async function fileBytes(form: FormData, key: string): Promise<Uint8Array | null> {
  const value = form.get(key);
  if (!(value instanceof File) || value.size === 0) return null;
  return new Uint8Array(await value.arrayBuffer());
}

export function hasFile(form: FormData, ...keys: string[]): boolean {
  return keys.some((key) => {
    const value = form.get(key);
    return value instanceof File && value.size > 0;
  });
}

/**
 * Uploads a file field if present (feature 003 US4). Returns the new public_id, the existing one
 * from `${key}Current`, or an error state that keeps the editor's other values.
 */
export async function resolveImage(
  form: FormData,
  key: string,
  upload: (bytes: Uint8Array) => Promise<string>,
): Promise<{ publicId: string | undefined } | { error: ActionState }> {
  const bytes = await fileBytes(form, key);
  const current = text(form, `${key}Current`) || undefined;
  if (!bytes) return { publicId: current };
  try {
    return { publicId: await upload(bytes) };
  } catch (error) {
    const reason =
      error instanceof Error && error.name === "ImageRejectedError"
        ? error.message
        : "Upload failed. Your other changes are kept; try again.";
    logger.warn("manage.upload_failed", {
      field: key,
      rejected: error instanceof Error && error.name === "ImageRejectedError",
    });
    return { error: { ok: false, errors: { [key]: reason }, values: formValues(form) } };
  }
}

export interface ManageResult {
  /** Cache tags to expire (Outcome.tags). */
  tags: string[];
  /** Where to go next; `?saved=1` is appended. */
  redirectTo: string;
  /** Entity and id for the log line. */
  entity: string;
  id: string;
}

export async function runManageAction(
  name: string,
  form: FormData,
  body: (ctx: ChangeContext) => Promise<ManageResult | ActionState>,
  options: { upload?: boolean; fieldNames?: Record<string, string> } = {},
): Promise<ActionState> {
  const { ipHash, limited } = await beginManageAction(options.upload ? "upload" : "write");
  const values = formValues(form);
  if (limited) return { ...limited, values } as ActionState;
  const ctx: ChangeContext = { source: "manage", ipHash, expectedUpdatedAt: versionOf(form) };
  let result: ManageResult | ActionState;
  try {
    result = await body(ctx);
  } catch (error) {
    const state = errorState(error, values, options.fieldNames ?? {});
    logger.info(`manage.${name}`, {
      outcome: state.conflict ? "conflict" : "rejected",
      ip_hash: ipHash,
    });
    if (state.errors?._form === UNEXPECTED) logger.error(`manage.${name}.failed`, { error });
    return state;
  }
  if (!("redirectTo" in result)) {
    // Every refusal keeps what the editor typed, whichever check refused it.
    return result.ok ? result : { ...result, values: result.values ?? values };
  }
  for (const tag of result.tags) updateTag(tag);
  logger.info(`manage.${name}`, {
    outcome: "ok",
    entity: result.entity,
    id: result.id,
    ip_hash: ipHash,
  });
  // A new URL each time, so the page re-renders with the new version (a same-URL redirect
  // could keep the old one and make the next action on the page look stale).
  const join = result.redirectTo.includes("?") ? "&" : "?";
  redirect(`${result.redirectTo}${join}saved=${Date.now().toString(36)}`);
}

const UNEXPECTED = "Something went wrong. Your changes were not saved; try again.";

function errorState(
  error: unknown,
  values: Record<string, string>,
  fieldNames: Record<string, string>,
): Extract<ActionState, { ok: false }> {
  if (error instanceof StaleError) return { ok: false, conflict: true, values };
  if (error instanceof ValidationError) {
    const errors: Record<string, string> = {};
    for (const [key, message] of Object.entries(error.fieldErrors)) {
      errors[fieldNames[key] ?? key] = message === "required" ? "Required." : message;
    }
    if (!Object.keys(errors).length || error.message.startsWith("Cannot publish")) {
      errors._form = error.message;
    }
    return { ok: false, errors, values };
  }
  if (error instanceof ConflictError || error instanceof NotFoundError) {
    return { ok: false, errors: { _form: error.message }, values };
  }
  return { ok: false, errors: { _form: UNEXPECTED }, values };
}

/** Zod issues → field errors keyed by form field name. */
export function zodFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
  fieldNames: Record<string, string> = {},
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "_form");
    const field = fieldNames[key] ?? key;
    errors[field] ??= issue.message;
  }
  return errors;
}
