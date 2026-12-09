import type { Metadata } from "next";
import { firstParam } from "@/lib/params";
import { CHANGE_ENTITIES, listChanges } from "@/server/queries/changes";
import { requireManage } from "../require-manage";

export const metadata: Metadata = { title: "Changes" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The editorial change log (feature 003 FR-017): newest first, optionally one item's history. */
export default async function ChangesPage({ searchParams }: Props) {
  await requireManage();
  const search = await searchParams;
  const entity = CHANGE_ENTITIES.find((e) => e === firstParam(search.entity));
  const entityId = firstParam(search.id)?.slice(0, 255);
  const rows = await listChanges({ entity, entityId: entity ? entityId : undefined, limit: 100 });
  return (
    <div className="flex flex-col gap-24">
      <h1 className="type-article-title m-0 text-heading">
        {entity && entityId ? "History" : "Recent changes"}
      </h1>
      <p className="type-body m-0 text-body">
        Every change made here or by the operator scripts, kept for 180 days. Who made a change is
        recorded only as a scrambled network identifier.
      </p>
      <table className="type-body w-full border-collapse text-left text-body">
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className="py-8 pr-12">
              When (UTC)
            </th>
            <th scope="col" className="py-8 pr-12">
              What
            </th>
            <th scope="col" className="py-8 pr-12">
              Action
            </th>
            <th scope="col" className="py-8 pr-12">
              Details
            </th>
            <th scope="col" className="py-8">
              From
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-border-light align-top">
              <td className="py-8 pr-12">
                <time dateTime={r.createdAt.toISOString()}>
                  {r.createdAt.toISOString().slice(0, 19).replace("T", " ")}
                </time>
              </td>
              <td className="py-8 pr-12">{r.entity}</td>
              <td className="py-8 pr-12">{r.action.replace("_", " ")}</td>
              <td className="py-8 pr-12 break-words">{r.summary}</td>
              <td className="py-8">
                {r.source === "script" ? "script" : `web ${r.ipHash?.slice(0, 8) ?? ""}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? <p className="type-body m-0 text-meta">No changes yet.</p> : null}
    </div>
  );
}
