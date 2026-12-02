import type { ReactNode } from "react";

/** Main column plus right sidebar at about 2:1 from lg; stacks below on smaller screens (§5.4). */
export function SidebarLayout({ children, sidebar }: { children: ReactNode; sidebar?: ReactNode }) {
  return (
    <div className="grid gap-40 lg:grid-cols-3">
      <div className="min-w-0 lg:col-span-2">{children}</div>
      {sidebar ? <aside className="flex min-w-0 flex-col gap-40">{sidebar}</aside> : null}
    </div>
  );
}
