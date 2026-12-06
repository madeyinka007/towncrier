import { Suspense } from "react";
import { readerAccountsEnabled } from "@/config/features";
import { toggleFollowAction } from "@/server/actions/reader-actions";
import { isFollowing } from "@/server/queries/follows";
import { getCurrentReader } from "@/server/services/auth/current-reader";

type Target = { type: "topic" | "author"; id: string };

/**
 * Follow a topic or author (FR-028, FR-029; §5.5 FollowButton). Account-based, no email. A plain
 * form inside <Suspense>, with the signed-out form as the fallback (research.md R-26).
 */
function FollowForm({
  target,
  label,
  next,
  following,
}: {
  target: Target;
  label: string;
  next: string;
  following: boolean;
}) {
  return (
    <form action={toggleFollowAction}>
      <input type="hidden" name="targetType" value={target.type} />
      <input type="hidden" name="targetId" value={target.id} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="mode" value={following ? "off" : "on"} />
      <button
        type="submit"
        aria-pressed={following}
        className="type-button inline-flex h-button cursor-pointer items-center border-0 bg-accent px-20 text-on-accent transition-shadow duration-base hover:shadow-press"
      >
        {following ? "Following" : label}
      </button>
    </form>
  );
}

async function FollowState(props: { target: Target; label: string; next: string }) {
  const reader = await getCurrentReader();
  const following = reader ? await isFollowing(reader.id, props.target) : false;
  return <FollowForm {...props} following={following} />;
}

export function FollowButton(props: { target: Target; label: string; next: string }) {
  if (!readerAccountsEnabled()) return null;
  return (
    <Suspense fallback={<FollowForm {...props} following={false} />}>
      <FollowState {...props} />
    </Suspense>
  );
}
