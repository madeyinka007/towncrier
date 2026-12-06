import { Suspense } from "react";
import { readerAccountsEnabled } from "@/config/features";
import { Icon } from "@/components/ui/icons/Icon";
import { toggleSaveAction } from "@/server/actions/reader-actions";
import { isSaved } from "@/server/queries/saved";
import { getCurrentReader } from "@/server/services/auth/current-reader";

/**
 * Save article (FR-027, FR-029; §5.5 SaveButton). A plain form, so it works without JavaScript.
 * The saved state depends on the reader, so it streams inside <Suspense>; the fallback is the
 * signed-out form, which keeps the cached page identical for everyone (research.md R-26).
 */
function SaveForm({ postId, next, saved }: { postId: string; next: string; saved: boolean }) {
  return (
    <form action={toggleSaveAction}>
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="mode" value={saved ? "off" : "on"} />
      <button
        type="submit"
        aria-pressed={saved}
        className="type-small inline-flex min-h-touch cursor-pointer items-center gap-6 border-0 bg-transparent px-0 text-heading hover:text-accent"
      >
        <Icon name={saved ? "bookmark" : "bookmark-o"} className="text-accent" />
        {saved ? "Saved" : "Save article"}
      </button>
    </form>
  );
}

async function SaveState({ postId, next }: { postId: string; next: string }) {
  const reader = await getCurrentReader();
  const saved = reader ? await isSaved(reader.id, postId) : false;
  return <SaveForm postId={postId} next={next} saved={saved} />;
}

export function SaveButton({ postId, next }: { postId: string; next: string }) {
  if (!readerAccountsEnabled()) return null;
  return (
    <Suspense fallback={<SaveForm postId={postId} next={next} saved={false} />}>
      <SaveState postId={postId} next={next} />
    </Suspense>
  );
}
