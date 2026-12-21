import type { CSSProperties, KeyboardEvent } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "../lib/utils";

export {
  estimateWrappedLines,
  tileArrowTop,
  tilePillTop,
  TILE_ARROW_SPACE,
  TILE_HEADING_SPACE,
  type TileCueOptions,
} from "../lib/treemap-tile-cue";

// Use only on a tile with an activation handler, never on tooltip-only areas.
export const treemapTileInteractionClassName =
  "group/treemap-tile cursor-pointer focus-visible:outline-none";

// Keep layout changes at their existing pace; interaction feedback is immediate.
export const treemapTileLayoutTransitionClassName =
  "motion-safe:transition-[inset-inline-start,left,top,width,height] motion-safe:duration-500 motion-safe:ease-in-out motion-reduce:transition-none";

// Apply only to decorative fills, never to the tile ancestor or its labels.
export const treemapTileFillInteractionClassName =
  "group-hover/treemap-tile:brightness-90 group-focus-visible/treemap-tile:brightness-90 motion-safe:transition-[background-color,filter] motion-safe:duration-[500ms,150ms] motion-reduce:transition-none";

// Swap the base stroke for the interaction stroke instead of stacking them.
export const treemapTileBaseBorderClassName =
  "group-hover/treemap-tile:opacity-0 group-focus-visible/treemap-tile:opacity-0";

export function TreemapTileInteractionCue({
  contrastingFocus = false,
}: {
  contrastingFocus?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-20 border-2 border-white opacity-0 group-hover/treemap-tile:opacity-100 group-focus-visible/treemap-tile:opacity-100 motion-safe:transition-opacity motion-safe:duration-150 ${contrastingFocus ? "group-[:focus-visible:not(:hover)]/treemap-tile:border-shuttle-gray" : ""}`}
    />
  );
}

/** Keyboard equivalent for existing div tiles with role=button. Native buttons
 * already handle these keys and must not use this helper. */
export function activateTreemapTileOnKeyDown(
  event: KeyboardEvent<HTMLElement>,
  activate: () => void,
) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (!event.repeat) activate();
  }
}

/**
 * Classes of the "opens details" cue: shown under the pointer (hover-capable
 * devices only: Tailwind's hover variants) and on keyboard focus of the
 * enclosing `group/treemap-tile` (see `treemapTileInteractionClassName`).
 * Its dark backing does not depend on the tile colour, so it reads on pale
 * and dark fills.
 */
export const TILE_CUE_CLASS =
  "pointer-events-none z-[3] bg-un-black/80 text-un-white shadow-md opacity-0 group-hover/treemap-tile:opacity-100 group-focus-visible/treemap-tile:opacity-100 motion-safe:transition-opacity motion-safe:duration-150";

/**
 * The compact "opens details" cue: a round arrow. Position it with
 * `className` and `style`: in the tile's top corner
 * (`absolute end-1.5 top-1.5`), or centred with `tileArrowTop`
 * (`absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2`, `top`).
 */
export function TileArrow({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        TILE_CUE_CLASS,
        "flex size-7 shrink-0 items-center justify-center rounded-full",
        className,
      )}
      style={style}
    >
      <ArrowRight className="size-4 rtl:-scale-x-100" strokeWidth={2.5} />
    </span>
  );
}

/**
 * The "opens details" cue of a large tile: words and an arrow, centred
 * horizontally, at `top` (from `tilePillTop`). The tile must be positioned
 * (`relative` or `absolute`).
 */
export function TileOpenPill({ label, top }: { label: string; top: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        TILE_CUE_CLASS,
        "absolute start-1/2 flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap rtl:translate-x-1/2",
      )}
      style={{ top }}
    >
      {label}
      <ArrowRight className="size-4 shrink-0 rtl:-scale-x-100" strokeWidth={2.5} />
    </span>
  );
}
