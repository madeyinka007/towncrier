import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

/**
 * Uploads made through the shared services that nothing uses (feature 003 spec edge case
 * "orphaned images are listed"): recorded as image uploads in content_changes, not deleted since,
 * and not referenced by any post (featured, OG or body image), category OG image or author photo.
 */
export async function findOrphanImages(
  limit = 100,
): Promise<Array<{ publicId: string; uploadedAt: Date }>> {
  const result = await db.execute<{ public_id: string; uploaded_at: Date }>(sql`
    SELECT u.entity_id AS public_id, max(u.created_at) AS uploaded_at
    FROM content_changes u
    WHERE u.entity = 'image' AND u.action = 'upload'
      AND NOT EXISTS (
        SELECT 1 FROM content_changes d
        WHERE d.entity = 'image' AND d.action = 'delete' AND d.entity_id = u.entity_id
          AND d.created_at >= u.created_at)
      AND NOT ${isReferenced(sql`u.entity_id`)}
    GROUP BY u.entity_id
    ORDER BY uploaded_at DESC
    LIMIT ${limit}`);
  return result.rows.map((r) => ({ publicId: r.public_id, uploadedAt: new Date(r.uploaded_at) }));
}

export async function isImageReferenced(publicId: string): Promise<boolean> {
  const result = await db.execute<{ used: boolean }>(
    sql`SELECT ${isReferenced(sql`${publicId}::text`)} AS used`,
  );
  return Boolean(result.rows[0]?.used);
}

function isReferenced(id: ReturnType<typeof sql>) {
  return sql`(
    EXISTS (SELECT 1 FROM posts p WHERE p.featured_image_public_id = ${id}
      OR p.og_image_public_id = ${id}
      OR strpos(p.body_markdown, 'cloudinary:' || ${id}) > 0)
    OR EXISTS (SELECT 1 FROM categories c WHERE c.og_image_public_id = ${id})
    OR EXISTS (SELECT 1 FROM authors a WHERE a.avatar_public_id = ${id})
  )`;
}
