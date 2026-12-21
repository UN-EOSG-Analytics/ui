/**
 * Pure geometry of the "opens details" cue on treemap tiles: where the
 * centred "See details" pill or the centred round arrow goes. Shared by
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
/** Room beside the text for the 28px arrow and a 6px gap. */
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
/** Room around the pill: above it, and between it and the label. */
export const TILE_PILL_MARGIN = 8;
/**
 * The least room around the round arrow, on each side. Smaller than the
 * pill's margin, so that the arrow stays centred in more tiles.
 */
export const TILE_ARROW_MARGIN = 4;
/** Approximate width of the "See details" pill for its words, in px. */
function pillWidth(cueLabel: string): number {
  return cueLabel.length * 7.5 + 24 + 22;
}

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
  /**
   * The value text, when shown. Used for a `compact` tile, where it shares
   * the line with the name.
   */
  valueLabel?: string;
}

/**
 * The "opens details" cue of a tile: the "See details" pill, or the round
 * arrow when the pill does not fit. Both are centred: the pill horizontally
 * (`TileOpenPill` centres itself), the arrow at `start` (its inline-start
 * offset). `top` is the offset of the cue's top edge.
 */
export type TileCue =
  | { kind: "pill"; top: number }
  | { kind: "arrow"; top: number; start: number };

/**
 * The cue centred in a free band of a tile, `free.top` to
 * `free.top + free.height`, across the tile's full width: the pill when it
 * fits (and `cueLabel` is given), else the round arrow. Null when neither
 * fits: open a larger copy of the tile instead (`MagnifiedTile`).
 *
 * For tiles that place their text differently from `GroupedTreemap` (a
 * heading at the top, for example): give the space that the text leaves.
 */
export function tileCueInSpace(
  width: number,
  free: { top: number; height: number },
  cueLabel: string | null,
): TileCue | null {
  if (
    cueLabel !== null &&
    width >= pillWidth(cueLabel) + 2 * TILE_PILL_MARGIN &&
    free.height >= TILE_PILL_HEIGHT + 2 * TILE_PILL_MARGIN
  ) {
    return {
      kind: "pill",
      top: free.top + Math.round((free.height - TILE_PILL_HEIGHT) / 2),
    };
  }
  if (
    width >= TILE_ARROW_SIZE + 2 * TILE_ARROW_MARGIN &&
    free.height >= TILE_ARROW_SIZE + 2 * TILE_ARROW_MARGIN
  ) {
    return {
      kind: "arrow",
      top: free.top + Math.round((free.height - TILE_ARROW_SIZE) / 2),
      start: Math.round((width - TILE_ARROW_SIZE) / 2),
    };
  }
  return null;
}

/**
 * The free space above the tile's label, as it shows under the pointer (the
 * full, wrapped name): its top offset and height. Null when the name does
 * not fit the width, or for a `compact` tile.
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
 * The arrow of a `compact` tile: its name and value share one line at the
 * bottom, under a heading. There is no room above the line, so the arrow
 * goes beside it: centred in the tile when the line ends before the
 * middle, else centred in the space after the line. Vertically centred
 * below the heading. Null when it does not fit.
 */
function compactArrow(
  name: string,
  rect: { width: number; height: number },
  { leading = false, valueLabel }: TileCueOptions,
): TileCue | null {
  const text = valueLabel ? `${name} ${valueLabel}` : name;
  const lineEnd = TILE_PADDING / 2 + text.length * TILE_CHAR_WIDTH;
  const top = leading ? TILE_HEADING_SPACE : 0;
  const bandHeight = rect.height - top;
  if (bandHeight < TILE_ARROW_SIZE + 2 * TILE_ARROW_MARGIN) return null;
  const centred = Math.round((rect.width - TILE_ARROW_SIZE) / 2);
  const afterLine = lineEnd + TILE_ARROW_MARGIN;
  const freeAfterLine = rect.width - TILE_ARROW_MARGIN - afterLine;
  if (freeAfterLine < TILE_ARROW_SIZE) return null;
  return {
    kind: "arrow",
    top: top + Math.round((bandHeight - TILE_ARROW_SIZE) / 2),
    start:
      centred >= afterLine
        ? centred
        : Math.round(afterLine + (freeAfterLine - TILE_ARROW_SIZE) / 2),
  };
}

/**
 * The cue of a `GroupedTreemap`-style tile (name and value at the bottom):
 * centred in the space above the label, or, on a `compact` tile, beside
 * its one line. Null when no centred cue fits: such a tile opens a larger
 * copy of itself under the pointer instead (`MagnifiedTile`). There is no
 * corner position.
 */
export function tileCue(
  name: string,
  cueLabel: string | null,
  rect: { width: number; height: number },
  options: TileCueOptions,
): TileCue | null {
  if (options.compact) return compactArrow(name, rect, options);
  const free = freeSpaceAboveLabel(name, rect, options);
  if (!free) return null;
  return tileCueInSpace(rect.width, free, cueLabel);
}

/**
 * Where the centred "See details" pill of a large tile goes: its top
 * offset, in the middle of the space above the label. Null when it does not
 * fit (see `tileCue`).
 */
export function tilePillTop(
  name: string,
  cueLabel: string,
  rect: { width: number; height: number },
  options: TileCueOptions,
): number | null {
  const cue = tileCue(name, cueLabel, rect, options);
  return cue?.kind === "pill" ? cue.top : null;
}

/**
 * Where the round arrow goes when the pill does not fit: its top offset,
 * centred in the space above the label. Null when it does not fit (see
 * `tileCue`, which also places the arrow of a compact tile).
 */
export function tileArrowTop(
  name: string,
  rect: { width: number; height: number },
  options: TileCueOptions,
): number | null {
  if (options.compact) return null;
  const cue = tileCue(name, null, rect, options);
  return cue?.kind === "arrow" ? cue.top : null;
}
