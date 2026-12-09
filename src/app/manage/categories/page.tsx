import type { Metadata } from "next";
import { ListTable, PageHeader } from "@/components/manage/ListTable";
import { SavedNotice } from "@/components/manage/Saved";
import { NavigationOrderForm } from "@/components/manage/TaxonomyForms";
import { firstParam } from "@/lib/params";
import { reorderNavigationAction } from "@/server/actions/manage/taxonomy";
import { listManageCategories } from "@/server/queries/manage";
import { requireManage } from "../require-manage";

export const metadata: Metadata = { title: "Categories" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CategoriesPage({ searchParams }: Props) {
  await requireManage();
  const [rows, search] = await Promise.all([listManageCategories(), searchParams]);
  const nav = rows.filter((r) => r.inNav);
  return (
    <div className="flex flex-col gap-30">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <PageHeader title="Sections" newHref="/manage/categories/new" newLabel="New section" />
      <ListTable
        columns={["Section", "Address", "In navigation", "Posts"]}
        empty="No sections yet."
        rows={rows.map((r) => ({
          key: r.id,
          href: `/manage/categories/${r.id}`,
          cells: [r.name, `/category/${r.slug}`, r.inNav ? `Yes (${r.navOrder})` : "No", r.posts],
        }))}
      />
      {nav.length > 1 ? (
        <section aria-labelledby="order-heading" className="flex max-w-[560px] flex-col gap-12">
          <h2 id="order-heading" className="type-section-title m-0 text-heading">
            Navigation order
          </h2>
          <NavigationOrderForm
            action={reorderNavigationAction}
            sections={nav.map((r) => ({
              id: r.id,
              name: r.name,
              navOrder: r.navOrder,
              version: r.updatedAt.toISOString(),
            }))}
          />
        </section>
      ) : null}
    </div>
  );
}
