import type { GlyphData } from "./glyphs";

interface SvgGlyphProps {
  glyph: GlyphData;
  /** Accessible name. Omit only when adjacent visible text already names the control. */
  label?: string;
  className?: string;
}

/**
 * Renders one glyph's path data as inline SVG in currentColor (constitution §5.5). Client
 * components import individual glyphs (`import { bars } from "./glyphs"`) and render them here,
 * so their bundles carry only the paths they use.
 */
export function SvgGlyph({ glyph, label, className }: SvgGlyphProps) {
  return (
    <svg
      viewBox={glyph.viewBox}
      width="1em"
      height="1em"
      fill="currentColor"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={glyph.d} transform={glyph.flip ? "translate(0 1536) scale(1 -1)" : undefined} />
    </svg>
  );
}
