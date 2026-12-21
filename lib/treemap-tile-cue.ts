/**
 * Pure geometry of the "opens details" cue on treemap tiles: where the
 * centred "See details" pill or the round arrow goes. Shared by
 * `GroupedTreemap` and by hand-made tile grids, so both place the same cue
 * by the same rules.
 *
 * The estimates use the desktop leaf text: 12px semibold, 15px lines, 8px
 * padding per side, with the name and value at the bottom of the tile.
 */

/** Average width of one character of the tile name, in px. */
export const TILE_CHAR_WIDTH = 6.8;
/** Line height of the tile name and value, in px. */
export const TILE_LINE_HEIGHT = 15;
/** Horizontal (and vertical) padding of the tile label, both sides, in px. */
export const TILE_PADDING = 16;
/** Room for the corner arrow (28px badge and its 6px inset). */
export const TILE_ARROW_SPACE = 34;
/** Height of the "See details" pill. */
export const TILE_PILL_HEIGHT = 32;
/** Size of the round arrow. */
export const TILE_ARROW_SIZE = 28;
/**
 * A row heading (28px) or subgroup label (24px) drawn over the top of a
 * tile covers this much of it.
 */
export const TILE_HEADING_SPACE = 28;
/** Room around the cue: above it, and between it and the label. */
export const TILE_PILL_MARGIN = 8;

/** Estimated line count of greedily wrapped text in a given width. */
export function estimateWrappedLines(text: string, width: number): number {
  const perLine = Math.floor(width / TILE_CHAR_WIDTH);
  if (perLine < 1) return Infinity;
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (word.length > perLine) return Infinity;
    const needed = used === 0 ? word.length : used + 1 + word.length;
    if (needed <= perLine) {
      used = needed;
    } else {
      lines += 1;
      used = word.length;
    }
  }
  return lines;
}

export interface TileCueOptions {
  /** The tile shows its value on a line below the name. */
  valueShown: boolean;
  /**
   * The tile's name and value share one line beside a heading that covers
   * the tile (a short row in `GroupedTreemap`). No centred cue then.
   */
  compact?: boolean;
  /**
   * A row heading or subgroup label is drawn over the top of this tile.
   * The cue goes below it. False when headings are drawn outside the tiles
   * (a separate band) or not at all.
   */
  leading?: boolean;
}

/**
 * The free space above the tile's label, as it shows under the pointer (the
 * full, wrapped name): its top offset and height. Null when the name does
 * not fit the width.
 */
function freeSpaceAboveLabel(
  name: string,
  rect: { width: number; height: number },
  { valueShown, compact = false, leading = false }: TileCueOptions,
): { top: number; height: number } | null {
  if (compact) return null;
  const nameLines = estimateWrappedLines(name, rect.width - TILE_PADDING);
  if (!Number.isFinite(nameLines)) return null;
  const labelHeight =
    TILE_PADDING + (nameLines + (valueShown ? 1 : 0)) * TILE_LINE_HEIGHT;
  const top = leading ? TILE_HEADING_SPACE : 0;
  return { top, height: rect.height - labelHeight - top };
}

/**
 * Where the centred "See details" pill of a large tile goes: its top
 * offset, in the middle of the space above the label. Null when it does not
 * fit: show the round arrow then (see `tileArrowTop`).
 */
export function tilePillTop(
  name: string,
  cueLabel: string,
  rect: { width: number; height: number },
  options: TileCueOptions,
): number | null {
  const pillWidth = cueLabel.length * 7.5 + 24 + 22;
  if (rect.width < pillWidth + 2 * TILE_PILL_MARGIN) return null;
  const free = freeSpaceAboveLabel(name, rect, options);
  if (!free || free.height < TILE_PILL_HEIGHT + 2 * TILE_PILL_MARGIN) {
    return null;
  }
  return free.top + Math.round((free.height - TILE_PILL_HEIGHT) / 2);
}

/**
 * Where the round arrow goes when the pill does not fit: its top offset,
 * centred in the space above the label. Null when that space is too small
 * to keep clear of the wrapped name: put the arrow in the tile's top corner
 * then.
 */
export function tileArrowTop(
  name: string,
  rect: { width: number; height: number },
  options: TileCueOptions,
): number | null {
  if (rect.width < TILE_ARROW_SIZE + 2 * TILE_PILL_MARGIN) return null;
  const free = freeSpaceAboveLabel(name, rect, options);
  if (!free || free.height < TILE_ARROW_SIZE + 2 * TILE_PILL_MARGIN) {
    return null;
  }
  return free.top + Math.round((free.height - TILE_ARROW_SIZE) / 2);
}
