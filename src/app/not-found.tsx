import Link from "next/link";
import { connection } from "next/server";
import { Container } from "@/components/layout/Container";
import { SearchForm } from "@/components/layout/SearchForm";
import { listNavCategories } from "@/server/queries/categories";

/** Branded 404 (contracts/routes.md § Error pages). Returned for unknown and non-public content. */
export default async function NotFound() {
  await connection();
  const categories = await listNavCategories();
  return (
    <Container className="py-40">
      <div className="mx-auto flex max-w-content flex-col gap-20 text-center">
        <p className="type-section-title m-0 text-accent">404</p>
        <h1 className="type-article-title m-0 text-heading">We Couldn&apos;t Find That Page</h1>
        <p className="type-body-lg m-0 text-body">
          The story you are looking for may have moved or is no longer available. Try a search or
          browse a section.
        </p>
        <div className="mx-auto w-full md:w-1/2">
          <SearchForm />
        </div>
        <ul className="m-0 flex list-none flex-wrap justify-center gap-12 p-0">
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/category/${category.slug}`}
                className="type-menu inline-flex min-h-touch items-center text-meta hover:text-heading"
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Container>
  );
}
