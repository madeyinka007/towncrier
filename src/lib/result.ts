/** Result shape every Server Action returns (contracts/server-actions.md). */
export type ErrorCode = "VALIDATION" | "RATE_LIMITED" | "NOT_FOUND" | "NO_VISITOR" | "UNEXPECTED";

export interface ActionError {
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail<T = never>(error: ActionError): ActionResult<T> {
  return { ok: false, error };
}
