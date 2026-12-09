import type { Metadata } from "next";
import { BodyImageForm, DeleteImageForm } from "@/components/manage/ImageForms";
import { SavedNotice } from "@/components/manage/Saved";
import { firstParam } from "@/lib/params";
import { deleteOrphanImageAction, uploadBodyImageAction } from "@/server/actions/manage/images";
import { listOrphanImages } from "@/server/services/images";
import { requireManage } from "../require-manage";

export const metadata: Metadata = { title: "Images" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Body-image uploads and unused uploads (feature 003 US4, spec edge cases). */
export default async function ImagesPage({ searchParams }: Props) {
  await requireManage();
  const [orphans, search] = await Promise.all([listOrphanImages(), searchParams]);
  return (
    <div className="flex max-w-[760px] flex-col gap-30">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <h1 className="type-article-title m-0 text-heading">Images</h1>
      <section aria-labelledby="upload-heading" className="flex flex-col gap-12">
        <h2 id="upload-heading" className="type-section-title m-0 text-heading">
          Image for a post body
        </h2>
        <p className="type-body m-0 text-body">
          Upload an image, then paste the snippet into the post body where it should appear. Add a
          caption after the address in quotes: <code>(cloudinary:… &quot;Caption&quot;)</code>.
        </p>
        <BodyImageForm action={uploadBodyImageAction} />
      </section>
      <section aria-labelledby="orphans-heading" className="flex flex-col gap-12">
        <h2 id="orphans-heading" className="type-section-title m-0 text-heading">
          Uploads not used anywhere
        </h2>
        {orphans.length === 0 ? (
          <p className="type-body m-0 text-meta">Every upload is in use.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-20 p-0">
            {orphans.map((o) => (
              <li
                key={o.publicId}
                className="flex flex-col gap-8 border-b border-border-light pb-16"
              >
                <p className="type-body m-0 text-heading">
                  <code>{o.publicId}</code>{" "}
                  <span className="type-label text-meta">
                    uploaded {o.uploadedAt.toISOString().slice(0, 16).replace("T", " ")} UTC
                  </span>
                </p>
                <DeleteImageForm action={deleteOrphanImageAction} publicId={o.publicId} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
