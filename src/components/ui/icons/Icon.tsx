import { GLYPHS, type GlyphName } from "./glyphs";
import { SvgGlyph } from "./SvgGlyph";

/**
 * Name-based icon for SERVER components. Client components must import individual glyphs and
 * use SvgGlyph instead, so the full glyph map never ships to the browser (constitution §10.3).
 */
export function Icon({
  name,
  label,
  className,
}: {
  name: GlyphName;
  label?: string;
  className?: string;
}) {
  return <SvgGlyph glyph={GLYPHS[name]} label={label} className={className} />;
}

export type { GlyphName };
