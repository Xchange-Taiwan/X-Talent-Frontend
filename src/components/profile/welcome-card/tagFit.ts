/**
 * Horizontal chrome of the 「+N」 chip: 9px padding + 1px border per side. Must
 * match MORE_CHIP_CLASSES in WelcomeCardTagRow.tsx. The chip keeps this size
 * for every tag size, so it is measured on its own rather than from a tag.
 */
export const MORE_CHIP_CHROME_X_PX = 20;
/** 「+N」 chip text size (`text-xs`), independent of the tag size. */
export const MORE_CHIP_FONT_SIZE_PX = 12;

/**
 * How many leading tags fit on one row next to the 「+N」 chip (Bonny Q5:
 * 「+N」 stays next to the last visible tag). Drops tags from the end until
 * the row fits; always keeps at least one tag, which then truncates.
 */
export function countTagsThatFit({
  tagWidths,
  rowWidth,
  gap,
  baseHiddenCount,
  chipWidth,
}: {
  tagWidths: readonly number[];
  rowWidth: number;
  gap: number;
  /** Tags the caller already left out of items (counted into 「+N」). */
  baseHiddenCount: number;
  /** Width of the 「+N」 chip for a given N. */
  chipWidth: (hidden: number) => number;
}): number {
  for (let shown = tagWidths.length; shown >= 1; shown -= 1) {
    const hidden = baseHiddenCount + (tagWidths.length - shown);
    const tags =
      tagWidths.slice(0, shown).reduce((sum, w) => sum + w, 0) +
      gap * (shown - 1);
    const total = tags + (hidden > 0 ? gap + chipWidth(hidden) : 0);
    // Half a pixel of slack for sub-pixel layout rounding.
    if (total <= rowWidth + 0.5) return shown;
  }
  return Math.min(1, tagWidths.length);
}

let measureCanvas: HTMLCanvasElement | null = null;

export function textWidth(
  text: string,
  style: Pick<
    CSSStyleDeclaration,
    'fontWeight' | 'fontSize' | 'fontFamily' | 'letterSpacing'
  >
): number {
  measureCanvas ??= document.createElement('canvas');
  const ctx = measureCanvas.getContext('2d');
  if (!ctx) return 0;
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const spacing = parseFloat(style.letterSpacing) || 0;
  return ctx.measureText(text).width + spacing * Array.from(text).length;
}

export function horizontalChrome(style: CSSStyleDeclaration): number {
  return (
    (parseFloat(style.paddingLeft) || 0) +
    (parseFloat(style.paddingRight) || 0) +
    (parseFloat(style.borderLeftWidth) || 0) +
    (parseFloat(style.borderRightWidth) || 0)
  );
}
