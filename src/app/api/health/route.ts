import { connection } from "next/server";
import { env } from "@/config/env";
import { pingDatabase } from "@/server/queries/health";

/** Liveness + DB check for Docker HEALTHCHECK and the deploy gate (contracts/http-api.md). */
export async function GET(): Promise<Response> {
  await connection();
  const ok = await pingDatabase(2_000);
  return Response.json(
    { status: ok ? "ok" : "error", version: env.GIT_SHA },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
