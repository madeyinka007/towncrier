/** "Saved" notice after a successful /manage action (redirected with ?saved=1). */
export function SavedNotice({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p
      role="status"
      className="type-body m-0 border border-border bg-surface-soft p-12 text-heading"
    >
      Saved. Readers will see the change within a minute.
    </p>
  );
}
