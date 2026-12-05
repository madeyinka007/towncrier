/** Display name from the provider's name, else the email's local part (data-model.md). */
export function displayNameFor(name: string | null | undefined, email: string): string {
  const fromName = name?.replace(/\s+/g, " ").trim();
  if (fromName) return fromName.slice(0, 80);
  const local =
    email
      .split("@")[0]
      ?.replace(/[._+-]+/g, " ")
      .trim() || "Reader";
  return local.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 80);
}

/** "ada@example.org" → "a••@example.org" for the confirm page. */
export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 1)}${"•".repeat(Math.max(2, Math.min(6, local.length - 1)))}@${domain}`;
}
