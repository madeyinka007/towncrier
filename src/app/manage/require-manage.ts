import "server-only";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { manageRouteEnabled } from "@/config/features";

/**
 * Every /manage page starts here (feature 003 research.md R-01): request time first, so the
 * runtime flag is never read during the build prerender, then 404 while the route is off.
 */
export async function requireManage(): Promise<void> {
  await connection();
  if (!manageRouteEnabled()) notFound();
}
