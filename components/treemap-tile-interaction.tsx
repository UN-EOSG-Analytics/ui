import * as React from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowRight } from "lucide-react";
import { cn } from "../lib/utils";
import {
  TILE_ARROW_SPACE,
  TILE_CHAR_WIDTH,
  TILE_PADDING,
  type TileCue,
} from "../lib/treemap-tile-cue";

export {
  estimateWrappedLines,
  tileArrowTop,
  tileCue,
  tileCueInSpace,
  tilePillTop,
  TILE_ARROW_SIZE,
  TILE_ARROW_SPACE,
  TILE_HEADING_SPACE,
  TILE_PILL_HEIGHT,
  type TileCue,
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
 * `className` and `style`, or use `TileCueMark` to place it from `tileCue`.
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

/**
 * The cue from `tileCue` or `tileCueInSpace`: the centred pill, or the
 * round arrow at its centred place. The tile must be positioned (`relative`
 * or `absolute`). Draws nothing for a null cue.
 */
export function TileCueMark({
  cue,
  label,
}: {
  cue: TileCue | null;
  /** The pill's words, as given to `tileCue`. */
  label: string;
}) {
  if (!cue) return null;
  if (cue.kind === "pill") return <TileOpenPill label={label} top={cue.top} />;
  return (
    <TileArrow
      className="absolute"
      style={{ insetInlineStart: cue.start, top: cue.top }}
    />
  );
}

/** Halo of white tile text over fills of several colours. */
export const TILE_LABEL_HALO =
  "0 0 2px rgb(0 0 0 / 0.85), 0 0 4px rgb(0 0 0 / 0.5)";

const MAGNIFIED_MIN_WIDTH = 128;
const MAGNIFIED_MAX_WIDTH = 248;
// Space between the pointer and the preview above it.
const MAGNIFIED_POINTER_GAP = 14;

/**
 * A tile shown as a larger copy (see `MagnifiedTile`).
 */
export interface MagnifiedLeaf {
  key: string;
  /** The tile opens details on click. */
  opens: boolean;
  /** Viewport point the preview sits above: the pointer, or the focused tile. */
  anchor: { x: number; y: number };
  name: string;
  value: React.ReactNode;
  color: string;
  textColor?: string;
  /** The tile's label halo (white text over fills of several colours). */
  halo?: boolean;
  /** The tile's segments, from `segmentOrigin`, as shares of its height. */
  segments?: readonly { key: string; share: number; color: string }[];
  /** Where the segments start. Default: the top. */
  segmentOrigin?: "top" | "bottom";
}

/**
 * A larger copy of a small tile, shown above the pointer like a tooltip, so
 * the pointer and the tiles around it stay visible. Use it on a tile too
 * small for its label and a centred cue (`tileCue` gives null), in place of
 * a tooltip. Show it on mouse enter and keyboard focus (anchor: the pointer,
 * or the tile's top centre), move it with the pointer, and hide it on mouse
 * leave, blur and click. Not on touch: a tap opens the details at once.
 */
export function MagnifiedTile({
  leaf,
  openLabel,
}: {
  leaf: MagnifiedLeaf;
  /** Shown when the tile opens details; the copy itself is not clickable. */
  openLabel?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [height, setHeight] = React.useState<number | null>(null);
  React.useLayoutEffect(() => {
    if (ref.current) setHeight(ref.current.offsetHeight);
  }, [leaf.key, leaf.name, leaf.value]);
  if (typeof document === "undefined") return null;
  const viewportWidth = document.documentElement.clientWidth;
  const width = Math.min(
    viewportWidth - 16,
    MAGNIFIED_MAX_WIDTH,
    Math.max(
      MAGNIFIED_MIN_WIDTH,
      Math.max(
        leaf.name.length,
        typeof leaf.value === "string" ? leaf.value.length : 8,
      ) *
        TILE_CHAR_WIDTH +
        TILE_PADDING +
        TILE_ARROW_SPACE,
    ),
  );
  const left = Math.max(
    8,
    Math.min(leaf.anchor.x - width / 2, viewportWidth - width - 8),
  );
  const ownHeight = height ?? 0;
  // Above the pointer; below it when there is no room above.
  const above = leaf.anchor.y - MAGNIFIED_POINTER_GAP - ownHeight >= 8;
  const top = above
    ? leaf.anchor.y - MAGNIFIED_POINTER_GAP - ownHeight
    : leaf.anchor.y + MAGNIFIED_POINTER_GAP + 8;
  return createPortal(
    <div
      ref={ref}
      aria-hidden="true"
      data-treemap-magnified=""
      className="pointer-events-none fixed z-50 flex flex-col gap-1 p-2 text-xs leading-tight text-white shadow-[0_0_0_2px_var(--color-un-white),0_8px_24px_rgba(0,0,0,0.28)]"
      style={{
        left,
        top,
        width,
        backgroundColor: leaf.color,
        color: leaf.textColor,
        textShadow: leaf.halo ? TILE_LABEL_HALO : undefined,
        visibility: height === null ? "hidden" : undefined,
      }}
    >
      {leaf.segments?.length ? (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-0 flex",
            leaf.segmentOrigin === "bottom" ? "flex-col-reverse" : "flex-col",
          )}
        >
          {leaf.segments.map((segment) => (
            <span
              key={segment.key}
              className="shrink-0"
              style={{
                height: `${segment.share * 100}%`,
                backgroundColor: segment.color,
              }}
            />
          ))}
        </span>
      ) : null}
      <span className="relative min-w-0 font-semibold break-words">
        {leaf.name}
      </span>
      <span className="relative tabular-nums">{leaf.value}</span>
      {openLabel && (
        <span className="relative mt-0.5 opacity-80">{openLabel}</span>
      )}
    </div>,
    document.body,
  );
}

