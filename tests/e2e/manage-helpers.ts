/** Feature 003: whether the server under test has the management route on. */
export const manageOn = process.env.FEATURE_MANAGE_ROUTE === "true";

/** Every /manage page path from contracts/routes.md; `[id]` becomes a random UUID. */
export function managePaths(): string[] {
  const id = crypto.randomUUID();
  return [
    "/manage",
    "/manage/posts",
    "/manage/posts/new",
    `/manage/posts/${id}`,
    "/manage/categories",
    "/manage/categories/new",
    `/manage/categories/${id}`,
    "/manage/tags",
    "/manage/tags/new",
    `/manage/tags/${id}`,
    "/manage/topics",
    "/manage/topics/new",
    `/manage/topics/${id}`,
    "/manage/authors",
    "/manage/authors/new",
    `/manage/authors/${id}`,
    "/manage/comments",
    "/manage/images",
    "/manage/changes",
  ];
}
