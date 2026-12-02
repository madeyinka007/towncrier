/** Reading time is derived from word count at 200 wpm, rounded up (constitution §7.3). */
export const WORDS_PER_MINUTE = 200;

export function countWords(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|-]/g, " ");
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu);
  return words ? words.length : 0;
}

export function readingMinutes(wordCount: number): number {
  if (!Number.isFinite(wordCount) || wordCount <= 0) return 1;
  return Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
}

/** Space-joined tag names used to weight tags in full-text search (research.md R-04). */
export function buildTagText(tagNames: readonly string[]): string {
  return [...new Set(tagNames.map((name) => name.trim()).filter(Boolean))].join(" ");
}
