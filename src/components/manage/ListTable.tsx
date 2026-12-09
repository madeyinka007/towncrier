import Link from "next/link";
import type { ReactNode } from "react";

/** Plain list table for /manage index pages (token styles only, Principle IV v4). */
export function ListTable({
  columns,
  rows,
  empty,
}: {
  columns: string[];
  rows: Array<{ key: string; href: string; cells: ReactNode[] }>;
  empty: string;
}) {
  if (!rows.length) return <p className="type-body m-0 text-meta">{empty}</p>;
  return (
    <table className="type-body w-full border-collapse text-left text-body">
      <thead>
        <tr className="border-b border-border">
          {columns.map((c) => (
            <th key={c} scope="col" className="py-8 pr-12">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-b border-border-light">
            {r.cells.map((cell, i) => (
              <td key={i} className="py-8 pr-12">
                {i === 0 ? (
                  <Link href={r.href} className="text-heading underline hover:text-accent">
                    {cell}
                  </Link>
                ) : (
                  cell
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PageHeader({
  title,
  newHref,
  newLabel,
}: {
  title: string;
  newHref?: string;
  newLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-12">
      <h1 className="type-article-title m-0 text-heading">{title}</h1>
      {newHref ? (
        <Link href={newHref} className="type-menu text-accent underline">
          {newLabel}
        </Link>
      ) : null}
    </div>
  );
}
