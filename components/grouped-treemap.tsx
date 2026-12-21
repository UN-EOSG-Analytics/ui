"use client";
import { Tooltip as SharedTooltip } from "./tooltip";
import { FinancialTooltip } from "./financial-tooltip";
import { ChartFrame } from "./chart-frame";

import * as React from "react";
import { createPortal } from "react-dom";
import { LayoutDashboard, List } from "lucide-react";
import {
  layoutGroupedTreemap,
  OTHER_ROWS_KEY,
  resolveTreemapZoom,
  type GroupedTreemapLayoutOptions,
  type TreemapRect,
  type TreemapZoomStep,
} from "../lib/grouped-treemap-layout";
import { typography } from "../lib/typography";
import { cn } from "../lib/utils";
import {
  RankedDetailList,
  type RankedDetailFilter,
  type RankedDetailItem,
  type RankedDetailListLabels,
} from "./ranked-detail-list";
import { SegmentedControl } from "./segmented-control";
import { ChartHeader } from "./chart-header";
import { SearchInput } from "./search-input";
import { foldForFilter } from "../lib/ranked-list";
import {
  estimateWrappedLines,
  tileArrowTop,
  tilePillTop,
  TILE_ARROW_SPACE,
  TILE_CHAR_WIDTH,
  TILE_LINE_HEIGHT,
  TILE_PADDING,
} from "../lib/treemap-tile-cue";
import {
  TileArrow,
  TileOpenPill,
  TreemapTileInteractionCue,
  treemapTileBaseBorderClassName,
  treemapTileFillInteractionClassName,
  treemapTileInteractionClassName,
  treemapTileLayoutTransitionClassName,
} from "./treemap-tile-interaction";

const NARROW_QUERY = "(max-width: 639px)";
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export {
  chooseSeparateRowCount,
  layoutBalancedTreemap,
  layoutGroupedTreemap,
  OTHER_ROWS_KEY,
  resolveTreemapZoom,
  treemapAreaError,
  type GroupedTreemapLayoutOptions,
  type ResolvedTreemapZoom,
  type TreemapZoomStep,
  type GroupedTreemapLeafLayout,
  type GroupedTreemapRowLayout,
  type GroupedTreemapSubgroupLayout,
  type TreemapLayoutLeaf,
  type TreemapLayoutRow,
  type TreemapLayoutSubgroup,
  type TreemapRect,
} from "../lib/grouped-treemap-layout";

export {
  TILE_CUE_CLASS,
  TileArrow,
  TileOpenPill,
  tileArrowTop,
  tilePillTop,
  type TileCueOptions,
} from "./treemap-tile-interaction";

export type TreemapSubgroupLabelVisibility =
  | "visible"
  | "auto"
  | "tooltip-only";

export interface GroupedTreemapSegment<TSegment = unknown> {
  key: string;
  label: string;
  value: number;
  /** Printed value label when layout uses a common converted area scale. */
  valueLabel?: string;
  color: string;
  data?: TSegment;
}

export interface GroupedTreemapLeaf<TLeaf = unknown, TSegment = unknown> {
  key: string;
  label: string;
  /** Unabbreviated name. Shown on hover and focus when it differs from `label`. */
  fullLabel?: string;
  listLabel?: string;
  listNote?: string;
  listValueLabel?: string;
  /** Other names that the list filter also matches, such as acronyms. */
  keywords?: readonly string[];
  value: number;
  /** Printed value label when layout uses a common converted area scale. */
  valueLabel?: string;
  /** Optional area weight; displayed values remain the published value. */
  layoutValue?: number;
  color?: string;
  /** CSS text colour for pale or otherwise exceptional fills; defaults to white. */
  textColor?: string;
  /** Pale fills need a contrasting keyboard-only outline; hover stays white. */
  paleFill?: boolean;
  /**
   * Dark halo around white label text, for segmented fills where the label
   * can cross from a dark segment into a pale one.
   */
  labelHalo?: boolean;
  /** Optional inset outline for leaves with pale fills. */
  borderColor?: string;
  /** Width of the inset outline in pixels. Defaults to one. */
  borderWidth?: number;
  /**
   * Optional fraction of the tile height outlined, from the side where the
   * segments start (`segmentOrigin`).
   */
  borderFraction?: number;
  /** Localized context appended only to the assistive leaf description. */
  accessibleDescription?: string;
  data?: TLeaf;
  segments?: readonly GroupedTreemapSegment<TSegment>[];
  onActivate?: (leaf: GroupedTreemapLeaf<TLeaf, TSegment>) => void;
}

export interface GroupedTreemapSubgroup<
  TSubgroup = unknown,
  TLeaf = unknown,
  TSegment = unknown,
> {
  key: string;
  label: string;
  /** Printed value label when layout uses a common converted area scale. */
  valueLabel?: string;
  data?: TSubgroup;
  labelVisibility?: TreemapSubgroupLabelVisibility;
  leaves: readonly GroupedTreemapLeaf<TLeaf, TSegment>[];
}

export interface GroupedTreemapRow<
  TRow = unknown,
  TSubgroup = unknown,
  TLeaf = unknown,
  TSegment = unknown,
> {
  key: string;
  label: string;
  /** Printed value label when layout uses a common converted area scale. */
  valueLabel?: string;
  labelColor?: string;
  /**
   * Shown right after the row heading text (the band, the heading over the
   * row, and the List view group heading), such as a small info button.
   * Rendered outside the heading's zoom or collapse button, so its clicks do
   * not zoom or open the row. Hidden when a narrow band shows only its
   * colour bar.
   */
  labelAddon?: React.ReactNode;
  /** Published group total when it differs from the sum of displayed leaves. */
  value?: number;
  data?: TRow;
  color?: string;
  subgroups?: readonly GroupedTreemapSubgroup<TSubgroup, TLeaf, TSegment>[];
  /** Direct leaves are normalized into an implicit, tooltip-only subgroup. */
  leaves?: readonly GroupedTreemapLeaf<TLeaf, TSegment>[];
}

/** Localized copy of the group zoom. */
export interface GroupedTreemapZoomLabels {
  /** Name of the breadcrumb navigation. */
  navigation?: string;
  /** Visible text of the first breadcrumb. */
  all?: string;
  /** Accessible name of the first breadcrumb. */
  backToAll?: string;
  /** Accessible name of a group label that zooms in. */
  zoomInto?: (groupLabel: string, total: string) => string;
  /** Live-region text after a zoom. */
  showing?: (groupLabel: string, count: number) => string;
  /** Live-region text after zooming out to the top. */
  showingAll?: string;
}

const DEFAULT_ZOOM_LABELS: Required<GroupedTreemapZoomLabels> = {
  navigation: "Chart zoom",
  all: "All",
  backToAll: "Back to all",
  zoomInto: (groupLabel, total) => `${groupLabel}, ${total}. Zoom in`,
  showing: (groupLabel, count) =>
    `Showing ${groupLabel}: ${count} ${count === 1 ? "item" : "items"}.`,
  showingAll: "Showing all groups.",
};

export interface GroupedTreemapViewLabels {
  /** Accessible name of the chart/list view control. */
  view?: string;
  chart?: string;
  list?: string;
  /** Accessible name of the ranked list. */
  listName?: string;
  /** `otherRows: "list"`: the name of an "Other (n)" band that opens the list. */
  openInList?: (label: string) => string;
  /** `otherRows: "list"`: the line above a list that shows only "Other (n)". */
  showingOnly?: (label: string) => string;
  /** `otherRows: "list"`: the button that shows all rows again. */
  showAll?: string;
  /**
   * The words of the "opens details" cue on a large tile under the pointer
   * or keyboard focus, and in the screen-reader description of every tile
   * that opens details.
   */
  seeDetails?: string;
  /**
   * The call to action in the enlarged copy of a small tile. The copy
   * follows the pointer and cannot be clicked, so it asks for a click on the
   * tile, as plain text without an arrow.
   */
  magnifiedOpen?: string;
}

const DEFAULT_VIEW_LABELS: Required<GroupedTreemapViewLabels> = {
  view: "Data view",
  chart: "Chart",
  list: "List",
  listName: "Ranked chart data",
  openInList: (label) => `Show ${label} in the list`,
  showingOnly: (label) => `Showing ${label}`,
  showAll: "Show all",
  seeDetails: "See details",
  magnifiedOpen: "Click to see details",
};

/** Options of the List view (see `RankedDetailList`). */
export interface GroupedTreemapListOptions {
  /** Rows before "Show more". `null` shows all rows, so that find sees them. */
  pageSize?: number | null;
  /** Heading level of group names in the list. */
  headingLevel?: 2 | 3 | 4 | 5;
  /** Show each row's rank by amount. */
  rank?: boolean;
  /** Show each row's share of the list total. */
  share?: boolean;
  /** A "Filter this list" field above the list. */
  filter?: RankedDetailFilter;
  labels?: RankedDetailListLabels;
}

export interface GroupedTreemapSummary {
  key: string;
  label: string;
  value: React.ReactNode;
}

interface GroupedTreemapSourceBase {
  key: string;
  label: React.ReactNode;
  href?: string;
  description?: React.ReactNode;
}

export type GroupedTreemapSource = GroupedTreemapSourceBase &
  (
    | {
        openInNewTab: true;
        href: string;
        /** Localized text such as “opens in a new tab”. */
        newTabLabel: React.ReactNode;
      }
    | {
        openInNewTab?: false;
        newTabLabel?: never;
      }
  );

export interface GroupedTreemapSearch {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  /**
   * "filter" (default) removes the tiles that do not match, so the layout
   * changes and a match can grow to fill the chart. "highlight" keeps the
   * layout: matching tiles stay as they are, the others fade, and the
   * summary line counts the matches. The List view filters in both modes.
   */
  mode?: "filter" | "highlight";
  /** `mode: "highlight"`: the match count, such as "3 matches". */
  matchesLabel?: (count: number) => string;
  predicate?: (
    leafLabel: string,
    subgroupLabel: string,
    rowLabel: string,
    query: string,
  ) => boolean;
}

export interface GroupedTreemapTooltipContext<
  TRow,
  TSubgroup,
  TLeaf,
  TSegment,
> {
  row: GroupedTreemapRow<TRow, TSubgroup, TLeaf, TSegment>;
  subgroup: GroupedTreemapSubgroup<TSubgroup, TLeaf, TSegment>;
  leaf: GroupedTreemapLeaf<TLeaf, TSegment>;
  breadcrumb: readonly string[];
}

export interface GroupedTreemapProps<
  TRow = unknown,
  TSubgroup = unknown,
  TLeaf = unknown,
  TSegment = unknown,
> {
  rows: readonly GroupedTreemapRow<TRow, TSubgroup, TLeaf, TSegment>[];
  /** Fixed pixels, any CSS height, or responsive height through `plotClassName`. */
  height?: number | string;
  className?: string;
  plotClassName?: string;
  plotStyle?: React.CSSProperties;
  search?: GroupedTreemapSearch;
  /** Optional compact control rendered beside search in the plot toolbar. */
  searchAccessory?: React.ReactNode;
  yearControl?: React.ReactNode;
  /** Filter pills above the row containing the view, year, and search controls. */
  filterControls?: React.ReactNode;
  /** Controls before the Chart/List selector in the main toolbar. */
  leadingControls?: React.ReactNode;
  controls?: React.ReactNode;
  controlsClassName?: string;
  /** Additional controls below the main toolbar. */
  secondaryControls?: React.ReactNode;
  hideHeader?: boolean;
  hideList?: boolean;
  /**
   * The first view on screens narrower than 640px. Small tiles cannot show
   * their names there, so the ranked list is the default. The user's own
   * choice is kept when the screen size changes.
   */
  narrowView?: "chart" | "list";
  /**
   * "start": the Chart / List choice is a small icon toggle first in the
   * toolbar, before the content controls. "toolbar" (default): a text toggle
   * after `leadingControls`.
   */
  viewControlPlacement?: "toolbar" | "start";
  /** Filtered records without chart geometry, such as nonpositive amounts. */
  additionalListItems?: readonly RankedDetailItem[];
  /** Options of the List view: all rows, headings, rank, share, filter. */
  listOptions?: GroupedTreemapListOptions;
  /**
   * Draw each leaf's segments in its list bar, for segments that split the
   * leaf's value (such as financing instruments). Off for decorative fills.
   */
  listSegments?: boolean;
  /**
   * Where leaf segments start: "top" (default) stacks them down from the
   * top, "bottom" stacks them up from the bottom, so a partly filled tile
   * fills like a glass. The tile, its outline and its enlarged copy follow.
   */
  segmentOrigin?: "top" | "bottom";
  footer?: React.ReactNode;
  /**
   * Height in pixels of a label band above each row (name, total, colour
   * bar). The tiles are laid out on the remaining area, so their areas stay
   * in proportion to their values. In value order, rows too small for a band
   * merge into one "Other (n)" row. Needs `showRowLabels`.
   */
  rowLabelSpace?: number;
  /** Label of the merged small rows in a banded layout. */
  otherRowsLabel?: (count: number) => string;
  /**
   * What a click on the merged "Other (n)" band does. "zoom" (default): it
   * zooms in, and small rows can merge again inside it. "list": it opens the
   * List view with only those n rows, and "Show all" shows every row again.
   * Use "list" when there are many small rows, so that readers do not step
   * through one "Other" inside another.
   */
  otherRows?: "zoom" | "list";
  showRowLabels?: boolean;
  /**
   * Key of the leaf whose details are open. That tile gets an outline and
   * `aria-current`; the fills of the other tiles are dimmed. `null` means
   * no selection.
   */
  selectedId?: string | null;
  /**
   * Banded layouts: a group label zooms into its group, so that its small
   * tiles become large. A breadcrumb ("All › group") and Escape zoom out.
   * Defaults to true; needs `rowLabelSpace`.
   */
  zoomable?: boolean;
  /**
   * Controlled zoom path (row keys; `OTHER_ROWS_KEY` for merged small rows).
   * Without it, the chart keeps its own zoom state.
   */
  zoomPath?: readonly string[];
  onZoomPathChange?: (path: string[]) => void;
  zoomLabels?: GroupedTreemapZoomLabels;
  viewLabels?: GroupedTreemapViewLabels;
  summaries?: readonly GroupedTreemapSummary[];
  /** Label for the automatically derived total used when summaries are absent. */
  totalLabel: React.ReactNode;
  /** Optional citation footer. Supply `sourceHeading` as localized copy. */
  sources?: readonly GroupedTreemapSource[];
  sourceHeading?: React.ReactNode;
  formatValue?: (value: number) => React.ReactNode;
  formatAccessibleValue?: (value: number) => string;
  /** Add a second value line to sufficiently large leaves. Canonical default is name-only. */
  showLeafValues?: boolean;
  renderTooltip?: (
    context: GroupedTreemapTooltipContext<TRow, TSubgroup, TLeaf, TSegment>,
  ) => React.ReactNode;
  /** Enable links inside tooltips, including keyboard access. */
  interactiveTooltip?: boolean;
  emptyContent?: React.ReactNode;
  layout?: GroupedTreemapLayoutOptions;
  leafLabelMinWidth?: number;
  leafLabelMinHeight?: number;
  leafValueMinWidth?: number;
  leafValueMinHeight?: number;
}

interface NormalizedSubgroup<
  TSubgroup,
  TLeaf,
  TSegment,
> extends GroupedTreemapSubgroup<TSubgroup, TLeaf, TSegment> {
  implicit?: boolean;
}

const IMPLICIT_SUBGROUP_SUFFIX = "__direct-leaves";

function layoutLeafKey(rowKey: string, subgroupKey: string, leafKey: string) {
  return `${rowKey}\u001f${subgroupKey}\u001f${leafKey}`;
}

function useElementSize<T extends HTMLElement>() {
  const [element, setElement] = React.useState<T | null>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });

  React.useEffect(() => {
    if (!element) return;
    const update = (width: number, height: number) => {
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    };
    const rect = element.getBoundingClientRect();
    update(rect.width, rect.height);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) update(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return [setElement, size] as const;
}

// A dimmed tile (another tile is selected) shows its fill at this opacity
// over the white page, with black text. Up to 0.5, every fill colour then
// composites to channels of at least 128, so black text keeps at least
// 5.2:1 contrast; 0.45 leaves a margin.
const DIMMED_FILL_OPACITY = 0.45;
const MAGNIFIED_MIN_WIDTH = 128;
const MAGNIFIED_MAX_WIDTH = 248;
// Space between the pointer and the preview above it.
const MAGNIFIED_POINTER_GAP = 14;

const LABEL_HALO = "0 0 2px rgb(0 0 0 / 0.85), 0 0 4px rgb(0 0 0 / 0.5)";

/**
 * Hover treatment of an activatable leaf. "tile": the tile itself shows the
 * full name and an arrow. "magnify": the tile is too small for that, so a
 * larger copy of it opens in place.
 */
function leafHoverMode(
  name: string,
  rect: TreemapRect,
  { labelShown, valueShown, compact }: {
    labelShown: boolean;
    valueShown: boolean;
    compact: boolean;
  },
): "tile" | "magnify" {
  if (!labelShown || rect.width < 64 || rect.height < 48) return "magnify";
  const width = rect.width - TILE_PADDING;
  if (compact) {
    return estimateWrappedLines(name, width - TILE_ARROW_SPACE - 64) <= 1
      ? "tile"
      : "magnify";
  }
  // The name sits at the bottom. It may use the full width until it reaches
  // the arrow at the top.
  const nameHeight =
    rect.height - TILE_PADDING - (valueShown ? TILE_LINE_HEIGHT : 0);
  const fullWidthLines = Math.floor(
    (nameHeight - TILE_ARROW_SPACE) / TILE_LINE_HEIGHT,
  );
  const lines = estimateWrappedLines(name, width);
  if (lines <= fullWidthLines) return "tile";
  return estimateWrappedLines(name, width - TILE_ARROW_SPACE) <=
    Math.floor(nameHeight / TILE_LINE_HEIGHT)
    ? "tile"
    : "magnify";
}

interface MagnifiedLeaf {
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
  segmentOrigin: "top" | "bottom";
}

/**
 * A larger copy of a small tile, shown above the pointer like a tooltip, so
 * the pointer and the tiles around it stay visible.
 */
function MagnifiedTile({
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
        textShadow: leaf.halo ? LABEL_HALO : undefined,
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

function rectStyle(rect: TreemapRect): React.CSSProperties {
  return {
    position: "absolute",
    insetInlineStart: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
  };
}

function normalizeRows<TRow, TSubgroup, TLeaf, TSegment>(
  rows: readonly GroupedTreemapRow<TRow, TSubgroup, TLeaf, TSegment>[],
  search?: GroupedTreemapSearch,
) {
  const query = search?.value.trim().toLocaleLowerCase() ?? "";
  const folded = foldForFilter(query);
  // Default: the visible label, the full name, the list label, the keywords
  // and the group labels, without case and accents.
  const leafMatches = (
    leaf: GroupedTreemapLeaf<TLeaf, TSegment>,
    subgroup: string,
    row: string,
  ) =>
    search?.predicate
      ? search.predicate(leaf.label, subgroup, row, query)
      : foldForFilter(
          [
            leaf.label,
            leaf.fullLabel,
            leaf.listLabel,
            ...(leaf.keywords ?? []),
            subgroup,
            row,
          ]
            .filter(Boolean)
            .join(" "),
        ).includes(folded);

  return rows
    .map((row) => {
      const direct: NormalizedSubgroup<TSubgroup, TLeaf, TSegment>[] = row
        .leaves?.length
        ? [
            {
              key: `${row.key}${IMPLICIT_SUBGROUP_SUFFIX}`,
              label: row.label,
              labelVisibility: "tooltip-only",
              leaves: row.leaves,
              implicit: true,
            },
          ]
        : [];
      const subgroups: NormalizedSubgroup<TSubgroup, TLeaf, TSegment>[] = [
        ...(row.subgroups ?? []),
        ...direct,
      ]
        .map((subgroup) => ({
          ...subgroup,
          leaves: subgroup.leaves.filter(
            (leaf) => !query || leafMatches(leaf, subgroup.label, row.label),
          ),
        }))
        .filter((subgroup) =>
          subgroup.leaves.some((leaf) => {
            const weight = leaf.layoutValue ?? leaf.value;
            return Number.isFinite(weight) && weight > 0;
          }),
        );
      return { ...row, subgroups };
    })
    .filter((row) => row.subgroups.length > 0);
}

function Tooltip({
  children,
  target,
}: {
  children: React.ReactNode;
  target: DOMRect;
}) {
  if (typeof document === "undefined") return null;
  const left = Math.min(
    Math.max(12, target.left + target.width / 2),
    Math.max(12, document.documentElement.clientWidth - 12),
  );
  const above = target.top > 112;
  return createPortal(
    <div
      role="tooltip"
      className={cn(
        typography.caption,
        "pointer-events-none fixed z-50 max-w-72 rounded-md border border-border bg-un-white px-3 py-2 text-un-black shadow-lg",
      )}
      style={{
        left,
        top: above ? target.top - 8 : target.bottom + 8,
        transform: above ? "translate(-50%, -100%)" : "translateX(-50%)",
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

function DefaultTooltip<TRow, TSubgroup, TLeaf, TSegment>({
  context,
  formatValue,
}: {
  context: GroupedTreemapTooltipContext<TRow, TSubgroup, TLeaf, TSegment>;
  formatValue: (value: number) => React.ReactNode;
}) {
  return (
    <FinancialTooltip
      title={context.leaf.label}
      parents={context.breadcrumb
        .filter((label) => label !== context.leaf.label)
        .map((label, index) => ({
          label,
          color: index === 0 ? context.row.color : undefined,
        }))}
      total={{ label: "Total", value: context.leaf.valueLabel ?? formatValue(context.leaf.value) }}
      rows={context.leaf.segments
        ?.filter((segment) => Number.isFinite(segment.value))
        .map((segment) => ({
          label: segment.label,
          value: segment.valueLabel ?? formatValue(segment.value),
          color: segment.color,
          share:
            segment.value >= 0 && context.leaf.value > 0
              ? segment.value / context.leaf.value
              : undefined,
        }))}
    />
  );
}

/**
 * Product-agnostic row → subgroup → leaf treemap. Products own taxonomy,
 * filtering semantics, colours and navigation; this component owns geometry,
 * responsive measurement, labelling, tooltips and keyboard interaction.
 */
export function GroupedTreemap<
  TRow = unknown,
  TSubgroup = unknown,
  TLeaf = unknown,
  TSegment = unknown,
>({
  rows,
  height = 720,
  className,
  plotClassName,
  plotStyle,
  search,
  searchAccessory,
  yearControl,
  filterControls,
  leadingControls,
  controls,
  controlsClassName,
  secondaryControls,
  hideHeader = false,
  hideList = false,
  viewControlPlacement = "toolbar",
  additionalListItems = [],
  footer,
  rowLabelSpace = 0,
  otherRowsLabel = (count) => `Other (${count})`,
  otherRows = "zoom",
  listOptions,
  listSegments = false,
  segmentOrigin = "top",
  showRowLabels = true,
  selectedId,
  zoomable = true,
  zoomPath: controlledZoomPath,
  onZoomPathChange,
  zoomLabels: zoomLabelOverrides,
  viewLabels: viewLabelOverrides,
  summaries,
  totalLabel,
  sources,
  sourceHeading,
  formatValue = (value) => value.toLocaleString(),
  formatAccessibleValue = (value) => value.toLocaleString(),
  showLeafValues = true,
  renderTooltip,
  interactiveTooltip = false,
  emptyContent = null,
  layout,
  leafLabelMinWidth,
  leafLabelMinHeight,
  leafValueMinWidth,
  leafValueMinHeight,
  narrowView = "list",
}: GroupedTreemapProps<TRow, TSubgroup, TLeaf, TSegment>) {
  const componentId = React.useId();
  const [view, setView] = React.useState<"chart" | "list">("chart");
  useIsomorphicLayoutEffect(() => {
    if (window.matchMedia(NARROW_QUERY).matches) setView(narrowView);
    // Only the first view depends on the screen; later the user decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const showList = view === "list" && !hideList;
  /** `otherRows: "list"`: the merged rows that the list shows alone. */
  const listCaption = React.useRef<HTMLSpanElement>(null);
  const [listRowsState, setListRows] = React.useState<{
    label: string;
    keys: readonly string[];
    /** The data the subset was taken from; other data drops the subset. */
    dataKey: string;
  } | null>(null);
  const [containerRef, size] = useElementSize<HTMLDivElement>();
  const [activeTooltip, setActiveTooltip] = React.useState<{
    key: string;
    target: DOMRect;
    content: React.ReactNode;
  } | null>(null);
  /** The activatable leaf under the pointer or keyboard focus. */
  const [hoveredLeaf, setHoveredLeaf] = React.useState<string | null>(null);
  const [magnifiedLeaf, setMagnifiedLeaf] =
    React.useState<MagnifiedLeaf | null>(null);
  const clearLeafHover = React.useCallback((key?: string) => {
    setHoveredLeaf((current) => (key === undefined || current === key ? null : current));
    setMagnifiedLeaf((current) =>
      key === undefined || current?.key === key ? null : current,
    );
  }, []);
  const highlightSearch = search?.mode === "highlight";
  const normalized = React.useMemo(
    () => normalizeRows(rows, highlightSearch ? undefined : search),
    [rows, search, highlightSearch],
  );
  // Highlight mode: the chart keeps all tiles; the list and the match set
  // come from the filtered rows.
  const searched = React.useMemo(
    () => (highlightSearch ? normalizeRows(rows, search) : normalized),
    [rows, search, highlightSearch, normalized],
  );
  const searchMatches = React.useMemo(() => {
    if (!highlightSearch || !search?.value.trim()) return null;
    return new Set(
      searched.flatMap((row) =>
        row.subgroups.flatMap((subgroup) =>
          subgroup.leaves.map((leaf) =>
            layoutLeafKey(row.key, subgroup.key, leaf.key),
          ),
        ),
      ),
    );
  }, [highlightSearch, search, searched]);
  const dataKey = React.useMemo(
    () =>
      JSON.stringify(
        normalized.map((row) => [
          row.key,
          row.subgroups.map((subgroup) =>
            subgroup.leaves.map((leaf) => [leaf.key, leaf.value]),
          ),
        ]),
      ),
    [normalized],
  );
  const listRows = listRowsState?.dataKey === dataKey ? listRowsState : null;
  const visibleTotal = React.useMemo(
    () =>
      normalized.reduce(
        (rowSum, row) =>
          rowSum +
          row.subgroups.reduce(
            (subgroupSum, subgroup) =>
              subgroupSum +
              subgroup.leaves.reduce(
                (leafSum, leaf) =>
                  leafSum +
                  (Number.isFinite(leaf.value) && leaf.value > 0
                    ? leaf.value
                    : 0),
                0,
              ),
            0,
          ),
        0,
      ),
    [normalized],
  );
  const displayedSummaries = summaries?.length
    ? summaries
    : [
        {
          key: "grouped-treemap-total",
          label: totalLabel,
          value: formatValue(visibleTotal),
        },
      ];
  const lookup = React.useMemo(
    () =>
      new Map(
        normalized.flatMap((row) =>
          row.subgroups.flatMap((subgroup) =>
            subgroup.leaves.map(
              (leaf) =>
                [
                  layoutLeafKey(row.key, subgroup.key, leaf.key),
                  { row, subgroup, leaf },
                ] as const,
            ),
          ),
        ),
      ),
    [normalized],
  );
  const banded = showRowLabels && rowLabelSpace > 0;
  const canZoom = banded && zoomable;
  const zoomLabels = { ...DEFAULT_ZOOM_LABELS, ...zoomLabelOverrides };
  const viewLabels = { ...DEFAULT_VIEW_LABELS, ...viewLabelOverrides };
  const [ownZoomPath, setOwnZoomPath] = React.useState<readonly string[]>([]);
  const requestedZoomPath = controlledZoomPath ?? ownZoomPath;
  // The breadcrumb strip at the top of a zoomed plot.
  const crumbHeight = rowLabelSpace + 4;
  const zoom = React.useMemo(() => {
    const layoutRows = normalized.map((row) => ({
      key: row.key,
      subgroups: row.subgroups.map((subgroup) => ({
        key: subgroup.key,
        leaves: subgroup.leaves.map((leaf) => ({
          key: layoutLeafKey(row.key, subgroup.key, leaf.key),
          value: leaf.layoutValue ?? leaf.value,
        })),
      })),
    }));
    const bounds = { x: 0, y: 0, width: size.width, height: size.height };
    const options = banded
      ? { ...layout, rowBandHeight: rowLabelSpace }
      : layout ?? {};
    return resolveTreemapZoom(
      layoutRows,
      bounds,
      {
        x: 0,
        y: crumbHeight,
        width: size.width,
        height: Math.max(0, size.height - crumbHeight),
      },
      options,
      canZoom ? requestedZoomPath : [],
    );
  }, [
    banded,
    canZoom,
    crumbHeight,
    layout,
    normalized,
    requestedZoomPath,
    rowLabelSpace,
    size.height,
    size.width,
  ]);
  const geometry = zoom.layout;
  const zoomed = zoom.path.length > 0;
  // The last step is one row: its label is the "here" of the breadcrumb.
  const zoomedRowKey =
    zoomed && zoom.path[zoom.path.length - 1] !== OTHER_ROWS_KEY
      ? zoom.path[zoom.path.length - 1]
      : null;
  const plotElement = React.useRef<HTMLDivElement | null>(null);
  const setPlotElement = React.useCallback(
    (element: HTMLDivElement | null) => {
      plotElement.current = element;
      containerRef(element);
    },
    [containerRef],
  );
  const [zoomAnnouncement, setZoomAnnouncement] = React.useState("");
  /** Where focus goes once the zoomed level is drawn. */
  const pendingZoomFocus = React.useRef<
    | { to: "tile" }
    | { to: "band"; key: string }
    | { to: "back" }
    | null
  >(null);
  const stepLabel = React.useCallback(
    (step: TreemapZoomStep) =>
      step.key === OTHER_ROWS_KEY
        ? otherRowsLabel(step.rowKeys.length)
        : normalized.find((row) => row.key === step.key)?.label ?? step.key,
    [normalized, otherRowsLabel],
  );
  const changeZoom = React.useCallback(
    (next: string[], focus: NonNullable<typeof pendingZoomFocus.current>) => {
      pendingZoomFocus.current = focus;
      setActiveTooltip(null);
      clearLeafHover();
      if (onZoomPathChange) onZoomPathChange(next);
      if (!controlledZoomPath) setOwnZoomPath(next);
    },
    [controlledZoomPath, onZoomPathChange, clearLeafHover],
  );
  const zoomIn = (key: string, byKeyboard: boolean) =>
    changeZoom([...zoom.path, key], byKeyboard ? { to: "tile" } : { to: "back" });
  const zoomOutTo = (depth: number) => {
    const left = zoom.path[depth];
    changeZoom(zoom.path.slice(0, depth), left ? { to: "band", key: left } : { to: "tile" });
  };
  // Announce and move focus once the new level is on screen.
  const zoomKey = zoom.path.join("\u001f");
  const previousZoomKey = React.useRef(zoomKey);
  React.useEffect(() => {
    if (previousZoomKey.current !== zoomKey) {
      previousZoomKey.current = zoomKey;
      const last = zoom.steps[zoom.steps.length - 1];
      setZoomAnnouncement(
        last
          ? zoomLabels.showing(
              stepLabel(last),
              geometry.reduce(
                (sum, row) =>
                  sum +
                  row.subgroups.reduce(
                    (count, subgroup) => count + subgroup.leaves.length,
                    0,
                  ),
                0,
              ),
            )
          : zoomLabels.showingAll,
      );
    }
    const target = pendingZoomFocus.current;
    const plot = plotElement.current;
    if (!target || !plot) return;
    const element =
      target.to === "band"
        ? (Array.from(
            plot.querySelectorAll<HTMLElement>("[data-treemap-zoom-row]"),
          ).find(
            (candidate) =>
              candidate.dataset.treemapZoomRow === target.key ||
              candidate.dataset.treemapZoomMembers
                ?.split("\u001f")
                .includes(target.key),
          ) ?? plot.querySelector<HTMLElement>("[data-treemap-tile]"))
        : target.to === "back"
          ? plot.querySelector<HTMLElement>("[data-treemap-zoom-back]")
          : plot.querySelector<HTMLElement>("[data-treemap-tile]");
    // Wait for the new level; a controlled path comes back a render later.
    if (!element) return;
    pendingZoomFocus.current = null;
    element.focus({ preventScroll: true });
  });
  // Escape zooms out one level when focus is in the chart. This listener runs
  // before a side panel's own Escape (document, capture), which then sees the
  // handled event and stays open.
  const zoomOutRef = React.useRef<() => void>(() => {});
  zoomOutRef.current = () => zoomOutTo(zoom.path.length - 1);
  React.useEffect(() => {
    if (!zoomed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target;
      const plot = plotElement.current;
      if (!(target instanceof Node) || !plot?.contains(target)) return;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      )
        return;
      event.preventDefault();
      zoomOutRef.current();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [zoomed]);
  const hasSelection =
    selectedId != null &&
    normalized.some((row) =>
      row.subgroups.some((subgroup) =>
        subgroup.leaves.some((leaf) => leaf.key === selectedId),
      ),
    );
  // Touch taps send emulated mouse events; show no hover tooltip for them.
  const lastPointerType = React.useRef<string | null>(null);

  const showTooltip = React.useCallback(
    (
      event:
        | React.MouseEvent<HTMLElement>
        | React.FocusEvent<HTMLElement>
        | React.PointerEvent<HTMLElement>,
      key: string,
      context: GroupedTreemapTooltipContext<TRow, TSubgroup, TLeaf, TSegment>,
    ) => {
      if (interactiveTooltip) return;
      // A tap on an activatable tile opens its details, not a hover preview.
      // Tiles without an action keep their tap-to-show tooltip (onPointerUp).
      if (
        context.leaf.onActivate &&
        lastPointerType.current === "touch" &&
        event.type !== "pointerup"
      )
        return;
      setActiveTooltip({
        key,
        target: event.currentTarget.getBoundingClientRect(),
        content: renderTooltip ? (
          renderTooltip(context)
        ) : (
          <DefaultTooltip context={context} formatValue={formatValue} />
        ),
      });
    },
    [formatValue, renderTooltip, interactiveTooltip],
  );

  const allListItems: RankedDetailItem[] = showList
    ? searched.flatMap((row) =>
          row.subgroups.flatMap((subgroup) =>
          subgroup.leaves.flatMap((leaf) => {
            const weight = leaf.layoutValue ?? leaf.value;
            if (!Number.isFinite(leaf.value) || !Number.isFinite(weight) || weight <= 0) return [];
            return [{
              id: layoutLeafKey(row.key, subgroup.key, leaf.key),
              label: leaf.listLabel ?? leaf.label,
              description: leaf.listNote,
              keywords: leaf.fullLabel
                ? [leaf.fullLabel, ...(leaf.keywords ?? [])]
                : leaf.keywords,
              amount: leaf.value,
              value: leaf.listValueLabel ?? leaf.valueLabel ?? formatValue(leaf.value),
              weight,
              color: row.color ?? leaf.borderColor ?? leaf.color,
              // Tiles stack segments from the bottom up; the list bar starts
              // with the bottom segment on the left.
              segments: listSegments
                ? [...(leaf.segments ?? [])].reverse().map((segment) => ({
                    id: segment.key,
                    amount: segment.value,
                    color: segment.color,
                  }))
                : undefined,
              group: {
                key: row.key,
                label: row.label,
                color: row.color,
                labelAddon: row.labelAddon,
              },
              subgroup: subgroup.implicit || subgroup.label === row.label ||
                (subgroup.leaves.length === 1 && subgroup.label === leaf.label)
                ? undefined
                : { key: subgroup.key, label: subgroup.label },
              onOpen: leaf.onActivate ? () => leaf.onActivate?.(leaf) : undefined,
            }];
          }),
        ),
      )
    : [];
  const listItems = listRows
    ? allListItems.filter((item) => listRows.keys.includes(item.group?.key ?? ""))
    : allListItems;
  const viewAtStart = viewControlPlacement === "start" && !hideHeader;
  const viewControl = !hideList && (
    <SegmentedControl
      label={viewLabels.view}
      iconOnly={viewAtStart}
      options={[
        { value: "chart", label: viewLabels.chart, icon: <LayoutDashboard aria-hidden="true" /> },
        { value: "list", label: viewLabels.list, icon: <List aria-hidden="true" /> },
      ]}
      value={view}
      onValueChange={(value) => {
        setView(value === "list" ? "list" : "chart");
        setListRows(null);
        setActiveTooltip(null);
        clearLeafHover();
      }}
    />
  );

  return (
    <ChartFrame
      className={className}
      footer={footer}
      header={
        !hideHeader && (
          <>
            {filterControls && <div className="mb-3">{filterControls}</div>}
            <ChartHeader
              yearControl={yearControl}
              controlsClassName={controlsClassName}
              controls={
                <>
                  {viewAtStart && viewControl}
                  {leadingControls}
                  {!viewAtStart && viewControl}
                  {controls}
                  {searchAccessory}
                </>
              }
              summaries={displayedSummaries}
              search={
                search ? (
                  <SearchInput
                    variant="border-bottom"
                    aria-label={search.label}
                    placeholder={search.placeholder}
                    value={search.value}
                    onChange={(event) =>
                      search.onChange(event.currentTarget.value)
                    }
                    showClear
                    onClear={() => search.onChange("")}
                    className="h-11 w-full text-base sm:h-9 sm:w-48 sm:text-sm"
                  />
                ) : undefined
              }
            />
            {secondaryControls}
            {searchMatches !== null && (
              <p
                role="status"
                className={cn(typography.caption, "mt-2 text-muted-foreground")}
              >
                {(search?.matchesLabel ??
                  ((count: number) =>
                    count === 0
                      ? "No matches"
                      : `${count} ${count === 1 ? "match" : "matches"} highlighted`))(
                  searchMatches.size,
                )}
              </p>
            )}
          </>
        )
      }
    >
      {hideHeader && viewControl}
      {showList ? (
        <>
          {listRows && (
            <p className={cn(typography.caption, "mb-2 flex flex-wrap items-center gap-x-3 gap-y-1")}>
              <span
                ref={listCaption}
                tabIndex={-1}
                className="scroll-mt-24 focus-visible:outline-none"
              >
                {viewLabels.showingOnly(listRows.label)}
              </span>
              <button
                type="button"
                onClick={() => setListRows(null)}
                className="inline-flex min-h-6 pointer-coarse:min-h-11 items-center rounded-sm text-un-blue-text underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-un-blue/50 focus-visible:outline-none"
              >
                {viewLabels.showAll}
              </button>
            </p>
          )}
          <RankedDetailList
            label={viewLabels.listName}
            items={listRows ? listItems : [...listItems, ...additionalListItems]}
            empty={emptyContent}
            {...listOptions}
            rankAmong={
              listRows ? [...allListItems, ...additionalListItems] : undefined
            }
          />
        </>
      ) : (
      <div
        ref={setPlotElement}
        data-treemap-zoomed={zoomed && size.width > 0 ? "" : undefined}
        className={cn(
          "relative h-[var(--grouped-treemap-height)] w-full overflow-hidden bg-un-white",
          plotClassName,
        )}
        style={
          {
            "--grouped-treemap-height":
              typeof height === "number" ? `${height}px` : height,
            ...plotStyle,
          } as React.CSSProperties
        }
      >
        {zoomed && size.width > 0 && (
          <nav
            aria-label={zoomLabels.navigation}
            className="absolute inset-x-0 top-0 z-30 flex items-center gap-1 overflow-hidden border-b border-border bg-un-white text-sm"
            style={{ height: crumbHeight - 2 }}
          >
            <ol className="flex min-w-0 items-center gap-1">
              <li className="shrink-0">
                <button
                  type="button"
                  data-treemap-zoom-back=""
                  aria-label={zoomLabels.backToAll}
                  title={`${zoomLabels.backToAll} (Esc)`}
                  onClick={() => zoomOutTo(0)}
                  className="inline-flex min-h-6 pointer-coarse:min-h-11 items-center gap-1 rounded-sm px-1 font-semibold text-un-blue-text underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-un-blue/50 focus-visible:outline-none"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="size-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M10 3 5 8l5 5" />
                  </svg>
                  {zoomLabels.all}
                </button>
              </li>
              {zoom.steps.map((step, index) => {
                const last = index === zoom.steps.length - 1;
                const label = stepLabel(step);
                return (
                  <li key={step.key} className={cn("flex items-center gap-1", last ? "min-w-0" : "shrink-0")}>
                    <span aria-hidden="true" className="text-shuttle-gray">
                      ›
                    </span>
                    {last ? (
                      <span
                        aria-current="location"
                        className="min-w-0 truncate font-semibold text-un-black"
                      >
                        {label}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => zoomOutTo(index + 1)}
                        className="inline-flex min-h-6 pointer-coarse:min-h-11 items-center rounded-sm px-1 text-un-blue-text underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-un-blue/50 focus-visible:outline-none"
                      >
                        {label}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        {geometry.length === 0 && size.width > 0
          ? emptyContent
          : geometry.map((rowLayout) => {
              const members = rowLayout.memberKeys
                ? normalized.filter((candidate) =>
                    rowLayout.memberKeys?.includes(candidate.key),
                  )
                : null;
              const ownRow = members
                ? null
                : normalized.find(
                    (candidate) => candidate.key === rowLayout.key,
                  );
              if (!members && !ownRow) return null;
              const rowLabel = members
                ? otherRowsLabel(members.length)
                : ownRow!.label;
              const rowTotal = (members ?? [ownRow!]).reduce(
                (sum, candidate) =>
                  sum +
                  (candidate.value ??
                    candidate.subgroups.reduce(
                      (subgroupSum, subgroup) =>
                        subgroupSum +
                        subgroup.leaves.reduce(
                          (subtotal, leaf) => subtotal + leaf.value,
                          0,
                        ),
                      0,
                    )),
                0,
              );
              const rowTotalLabel =
                ownRow?.valueLabel ?? formatValue(rowTotal);
              const rowColor = members
                ? "var(--color-shuttle-gray)"
                : ownRow!.color ?? ownRow!.labelColor ?? "var(--color-un-blue)";
              // A group label zooms in, unless its group is all that is drawn.
              const bandOpensList =
                members !== null && otherRows === "list" && !hideList;
              const bandZooms =
                !bandOpensList &&
                canZoom &&
                geometry.length > 1 &&
                rowLayout.key !== zoomedRowKey;
              const BandElement =
                bandZooms || bandOpensList ? "button" : "div";
              // Narrow bands (a small group beside a larger one) step down:
              // name and total, then the name alone, then only the colour
              // bar. The title and accessible name always keep both.
              const bandWidth = rowLayout.band?.width ?? 0;
              const estimatedText = (text: React.ReactNode) =>
                (typeof text === "string" ? text.length : 6) * 7.5;
              const bandMode =
                bandWidth >=
                estimatedText(rowLabel) +
                  estimatedText(rowTotalLabel) +
                  (bandZooms ? 44 : 24) +
                  (ownRow?.labelAddon ? 24 : 0)
                  ? "full"
                  : bandWidth >= 64
                    ? "name"
                    : "bar";
              return (
                <section
                  key={rowLayout.key}
                  aria-label={rowLabel}
                  className="contents"
                >
                  {showRowLabels && banded && rowLayout.band && (
                    // The button covers the whole band through its ::after;
                    // the add-on sits above it, so its clicks stay its own.
                    <div
                      data-treemap-row-band=""
                      title={`${members ? `${rowLabel}: ${members.map((member) => member.label).join(", ")}` : rowLabel} ${rowTotalLabel}`}
                      className={cn(
                        "absolute z-20 flex items-center gap-1.5 overflow-hidden bg-un-white text-start text-sm motion-safe:transition-[inset-inline-start,top,width] motion-safe:duration-500 motion-safe:ease-in-out",
                        (bandOpensList || bandZooms) &&
                          "focus-within:z-30",
                      )}
                      style={{
                        insetInlineStart: rowLayout.band.x,
                        top: rowLayout.band.y,
                        width: rowLayout.band.width,
                        height: rowLayout.band.height,
                        paddingInlineEnd: Math.min(6, rowLayout.band.width * 0.1),
                      }}
                    >
                      <BandElement
                        {...(bandOpensList
                          ? {
                              type: "button" as const,
                              "aria-label": `${viewLabels.openInList(rowLabel)}, ${formatAccessibleValue(rowTotal)}`,
                              onClick: () => {
                                setActiveTooltip(null);
                                clearLeafHover();
                                setListRows({
                                  label: rowLabel,
                                  keys: members.map((member) => member.key),
                                  dataKey,
                                });
                                setView("list");
                                // The list is shorter than the chart: show its
                                // caption and move focus there.
                                requestAnimationFrame(() =>
                                  listCaption.current?.focus(),
                                );
                              },
                            }
                          : {})}
                        {...(bandZooms
                          ? {
                              type: "button" as const,
                              "data-treemap-zoom-row": rowLayout.key,
                              "data-treemap-zoom-members":
                                rowLayout.memberKeys?.join("\u001f"),
                              "aria-label": zoomLabels.zoomInto(
                                members
                                  ? `${rowLabel}: ${members.map((member) => member.label).join(", ")}`
                                  : rowLabel,
                                ownRow?.valueLabel ??
                                  formatAccessibleValue(rowTotal),
                              ),
                              onClick: (event: React.MouseEvent) =>
                                zoomIn(rowLayout.key, event.detail === 0),
                            }
                          : {})}
                        className={cn(
                          "flex h-full min-w-0 items-center gap-1.5 text-start",
                          bandOpensList &&
                            "group/treemap-band-button peer/treemap-band-button cursor-pointer after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-un-blue/60 focus-visible:after:ring-inset",
                          bandZooms &&
                            "group/treemap-band-button peer/treemap-band-button cursor-zoom-in after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-un-blue/60 focus-visible:after:ring-inset",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: rowColor }}
                        />
                        <span
                          className={cn(
                            "min-w-0 truncate font-semibold text-un-black",
                            bandMode === "bar" && "sr-only",
                            bandZooms &&
                              "decoration-1 underline-offset-2 group-hover/treemap-band-button:underline",
                          )}
                        >
                          {rowLabel}
                          {members && (
                            <span className="sr-only">
                              {": "}
                              {members.map((member) => member.label).join(", ")}
                            </span>
                          )}
                        </span>
                      </BandElement>
                      {ownRow?.labelAddon && bandMode !== "bar" && (
                        <span className="relative z-[1] flex shrink-0 items-center">
                          {ownRow.labelAddon}
                        </span>
                      )}
                      {/* A button names the total in its aria-label. */}
                      <span
                        aria-hidden={
                          bandZooms || bandOpensList ? true : undefined
                        }
                        className={cn(
                          "shrink-0 text-shuttle-gray tabular-nums",
                          bandMode !== "full" && "sr-only",
                        )}
                      >
                        {rowTotalLabel}
                      </span>
                      {bandZooms && bandMode === "full" && (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          className="size-3.5 shrink-0 text-shuttle-gray peer-hover/treemap-band-button:text-un-blue peer-focus-visible/treemap-band-button:text-un-blue"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        >
                          <circle cx="7" cy="7" r="4.5" />
                          <path d="m10.5 10.5 3.5 3.5M5 7h4M7 5v4" />
                        </svg>
                      )}
                    </div>
                  )}
                  {showRowLabels && !banded && ownRow && (
                    <div
                      className="pointer-events-none absolute start-0 top-0 z-20 flex max-w-[60%] items-center gap-x-1 bg-white/90 px-1.5 py-1 text-sm font-bold shadow-sm motion-safe:transition-[inset-inline-start,top] motion-safe:duration-500 motion-safe:ease-in-out"
                      style={{
                        insetInlineStart: rowLayout.rect.x,
                        top: rowLayout.rect.y,
                        maxWidth: Math.min(rowLayout.rect.width, size.width * 0.6),
                        paddingInline: Math.min(6, rowLayout.rect.width * 0.1),
                        color:
                          ownRow.labelColor ??
                          ownRow.color ??
                          "var(--color-un-blue)",
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="me-0.5 size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: rowColor }}
                      />
                      {/* A long label truncates; the add-on and total stay. */}
                      <span className="min-w-0 truncate">{rowLabel}</span>
                      {ownRow.labelAddon && (
                        <span className="pointer-events-auto flex shrink-0 items-center font-normal">
                          {ownRow.labelAddon}
                        </span>
                      )}
                      <span className="shrink-0 font-normal tabular-nums">
                        {rowTotalLabel}
                      </span>
                    </div>
                  )}
                  {rowLayout.subgroups.map((subgroupLayout) => {
                    const row = normalized.find(
                      (candidate) =>
                        candidate.key ===
                        (subgroupLayout.rowKey ?? rowLayout.key),
                    );
                    const subgroup = row?.subgroups.find(
                      (candidate) => candidate.key === subgroupLayout.key,
                    );
                    if (!row || !subgroup) return null;
                    const subgroupLabelVisibility =
                      subgroup.labelVisibility ?? "tooltip-only";
                    const showSubgroupLabel =
                      subgroupLabelVisibility === "visible" ||
                      (subgroupLabelVisibility === "auto" &&
                        subgroupLayout.rect.width >= 130 &&
                        subgroupLayout.rect.height >= 72);
                    return (
                      <div key={`${row.key}\u001f${subgroup.key}`} className="contents">
                        {showSubgroupLabel && !subgroup.implicit && (
                          <div
                            className="pointer-events-none absolute start-0 top-0 z-20 max-w-[60%] truncate bg-white/90 px-1.5 py-1 text-xs font-bold shadow-sm"
                            style={{
                              insetInlineStart: subgroupLayout.rect.x,
                              top: subgroupLayout.rect.y,
                              color: row.color ?? "var(--color-un-blue)",
                            }}
                          >
                            {subgroup.label}{" "}
                            <span className="font-normal tabular-nums">
                              {subgroup.valueLabel ?? formatValue(
                                subgroup.leaves.reduce(
                                  (sum, leaf) => sum + leaf.value,
                                  0,
                                ),
                              )}
                            </span>
                          </div>
                        )}
                        {subgroupLayout.leaves.map((leafLayout) => {
                          const item = lookup.get(leafLayout.key);
                          if (!item) return null;
                          const { leaf } = item;
                          const breadcrumb = subgroup.implicit
                            ? [row.label]
                            : [row.label, subgroup.label];
                          const context = { row, subgroup, leaf, breadcrumb };
                          const visibleSegments =
                            leaf.segments?.filter(
                              (segment) =>
                                Number.isFinite(segment.value) &&
                                segment.value > 0,
                            ) ?? [];
                          const segmentTotal = visibleSegments.reduce(
                            (sum, segment) => sum + segment.value,
                            0,
                          );
                          // Preserve an unclassified remainder as the leaf's base fill. If supplied
                          // segments exceed the leaf value, scale only that over-specified composition.
                          const segmentDenominator = Math.max(
                            leaf.value,
                            segmentTotal,
                          );
                          const accessibleSegments = visibleSegments
                            .map(
                              (segment) =>
                                `${segment.label}: ${segment.valueLabel ?? formatAccessibleValue(segment.value)}`,
                            )
                            .join(", ");
                          const description = [
                            breadcrumb.join(" › "),
                            `${leaf.label}: ${leaf.valueLabel ?? formatAccessibleValue(leaf.value)}`,
                            accessibleSegments || null,
                            leaf.accessibleDescription?.trim() || null,
                            // The open item's panel is open already.
                            leaf.onActivate && !(hasSelection && leaf.key === selectedId)
                              ? viewLabels.seeDetails
                              : null,
                          ]
                            .filter((part): part is string => Boolean(part))
                            .map((part) =>
                              /[.!?…。！？؟۔]$/u.test(part) ? part : `${part}.`,
                            )
                            .join(" ");
                          const Element = leaf.onActivate ? "button" : "div";
                          const selected =
                            hasSelection && leaf.key === selectedId;
                          const searchMiss =
                            searchMatches !== null &&
                            !searchMatches.has(leafLayout.key);
                          const searchHit =
                            searchMatches !== null && !searchMiss;
                          const dimmed =
                            (hasSelection && !selected) || searchMiss;
                          const descriptionId = `${componentId}-${encodeURIComponent(row.key)}-${encodeURIComponent(subgroup.key)}-${encodeURIComponent(leaf.key)}`;
                          const canShowLabel =
                            leafLayout.rect.width >
                              (leafLabelMinWidth ?? size.width * 0.04) &&
                            leafLayout.rect.height >
                              (leafLabelMinHeight ?? size.height * 0.03);
                          // A short row's heading overlays its leading tile. Reserve
                          // one bottom-aligned line for that tile's name and value.
                          // 72px accommodates the heading, two text lines and padding.
                          const compactLeadingLabel =
                            !banded &&
                            rowLayout.rect.height < 72 &&
                            Math.abs(leafLayout.rect.x - rowLayout.rect.x) <
                              1 &&
                            Math.abs(leafLayout.rect.y - rowLayout.rect.y) < 1;
                          // Once the name fits, a value needs another line, not twice
                          // the tile width. Allow truncation on narrow tiles, and use
                          // the desktop text footprint: 15px per line + 16px padding.
                          const valueLabelHeight =
                            (compactLeadingLabel ? 1 : 2) * 15 + 16;
                          const canShowValue =
                            showLeafValues &&
                            canShowLabel &&
                            leafLayout.rect.width > (leafValueMinWidth ?? 0) &&
                            leafLayout.rect.height >=
                              (leafValueMinHeight ?? valueLabelHeight);
                          const fullName = leaf.fullLabel ?? leaf.label;
                          const hoverMode = leaf.onActivate
                            ? leafHoverMode(fullName, leafLayout.rect, {
                                labelShown: canShowLabel,
                                valueShown: canShowValue,
                                compact: compactLeadingLabel,
                              })
                            : null;
                          const expanded =
                            hoverMode === "tile" &&
                            hoveredLeaf === leafLayout.key;
                          // A heading drawn over the tile's top: the row's
                          // own heading (not a band beside the tiles) or a
                          // shown subgroup label, at its top-left tile.
                          const underHeading =
                            (showRowLabels &&
                              !banded &&
                              !rowLayout.memberKeys &&
                              Math.abs(leafLayout.rect.x - rowLayout.rect.x) < 1 &&
                              Math.abs(leafLayout.rect.y - rowLayout.rect.y) < 1) ||
                            (showSubgroupLabel &&
                              !subgroup.implicit &&
                              Math.abs(leafLayout.rect.x - subgroupLayout.rect.x) < 1 &&
                              Math.abs(leafLayout.rect.y - subgroupLayout.rect.y) < 1);
                          const cueOptions = {
                            valueShown: canShowValue,
                            compact: compactLeadingLabel,
                            leading: underHeading,
                          };
                          const pillTop =
                            hoverMode === "tile"
                              ? tilePillTop(
                                  fullName,
                                  viewLabels.seeDetails,
                                  leafLayout.rect,
                                  cueOptions,
                                )
                              : null;
                          // No room for the pill: the round arrow, centred
                          // above the name when it clears it, else in the
                          // corner.
                          const arrowTop =
                            hoverMode === "tile" && pillTop === null
                              ? tileArrowTop(
                                  fullName,
                                  leafLayout.rect,
                                  cueOptions,
                                )
                              : null;
                          const tileColor =
                            leaf.color ?? row.color ?? "var(--color-un-blue)";
                          const startLeafHover = (
                            event:
                              | React.MouseEvent<HTMLElement>
                              | React.FocusEvent<HTMLElement>,
                          ) => {
                            const bounds =
                              event.currentTarget.getBoundingClientRect();
                            const anchor =
                              "clientX" in event
                                ? { x: event.clientX, y: event.clientY }
                                : {
                                    x: bounds.left + bounds.width / 2,
                                    y: bounds.top,
                                  };
                            // A tap opens the details at once: no preview.
                            if (
                              event.type === "mouseenter" &&
                              lastPointerType.current === "touch"
                            )
                              return;
                            setActiveTooltip(null);
                            setHoveredLeaf(leafLayout.key);
                            setMagnifiedLeaf(
                              hoverMode === "magnify"
                                ? {
                                    key: leafLayout.key,
                                    opens: Boolean(leaf.onActivate),
                                    anchor,
                                    name: fullName,
                                    value:
                                      leaf.valueLabel ?? formatValue(leaf.value),
                                    color: tileColor,
                                    textColor: leaf.textColor,
                                    halo: leaf.labelHalo,
                                    segmentOrigin,
                                    segments:
                                      segmentDenominator > 0
                                        ? visibleSegments.map((segment) => ({
                                            key: segment.key,
                                            share:
                                              segment.value /
                                              segmentDenominator,
                                            color: segment.color,
                                          }))
                                        : undefined,
                                  }
                                : null,
                            );
                          };
                          const tile = (
                            <Element
                              key={leafLayout.key}
                              type={leaf.onActivate ? "button" : undefined}
                              tabIndex={leaf.onActivate ? undefined : 0}
                              aria-label={leaf.label}
                              aria-describedby={descriptionId}
                              aria-current={selected ? "true" : undefined}
                              data-selected={selected ? "" : undefined}
                              data-treemap-tile=""
                              onClick={
                                leaf.onActivate
                                  ? () => {
                                      setActiveTooltip(null);
                                      clearLeafHover();
                                      leaf.onActivate?.(leaf);
                                    }
                                  : undefined
                              }
                              onPointerEnter={(event) => {
                                lastPointerType.current = event.pointerType;
                              }}
                              onPointerDown={(event) => {
                                lastPointerType.current = event.pointerType;
                              }}
                              onKeyDown={() => {
                                lastPointerType.current = null;
                              }}
                              onMouseEnter={(event) =>
                                hoverMode
                                  ? startLeafHover(event)
                                  : showTooltip(event, leafLayout.key, context)
                              }
                              onMouseMove={
                                hoverMode === "magnify"
                                  ? (event) => {
                                      const anchor = {
                                        x: event.clientX,
                                        y: event.clientY,
                                      };
                                      setMagnifiedLeaf((current) =>
                                        current?.key === leafLayout.key
                                          ? { ...current, anchor }
                                          : current,
                                      );
                                    }
                                  : undefined
                              }
                              onMouseLeave={() =>
                                hoverMode
                                  ? clearLeafHover(leafLayout.key)
                                  : setActiveTooltip((current) =>
                                      current?.key === leafLayout.key
                                        ? null
                                        : current,
                                    )
                              }
                              onFocus={(event) =>
                                hoverMode
                                  ? startLeafHover(event)
                                  : showTooltip(event, leafLayout.key, context)
                              }
                              onBlur={() =>
                                hoverMode
                                  ? clearLeafHover(leafLayout.key)
                                  : setActiveTooltip((current) =>
                                      current?.key === leafLayout.key
                                        ? null
                                        : current,
                                    )
                              }
                              onPointerUp={
                                !leaf.onActivate
                                  ? (event) => {
                                      if (event.pointerType === "touch")
                                        showTooltip(
                                          event,
                                          leafLayout.key,
                                          context,
                                        );
                                    }
                                  : undefined
                              }
                              className={cn(
                                "group absolute isolate overflow-hidden p-0 text-start text-white",
                                treemapTileLayoutTransitionClassName,
                                "focus-visible:z-20 focus-visible:outline-none",
                                !leaf.onActivate &&
                                  "focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset",
                                leaf.onActivate &&
                                  treemapTileInteractionClassName,
                                selected && "z-10",
                                searchHit &&
                                  "z-10 shadow-[inset_0_0_0_3px_var(--color-un-black)]",
                                searchMiss && "opacity-60",
                              )}
                              style={{
                                ...rectStyle(leafLayout.rect),
                                // Dim the fill only. Dark text on the lighter fill
                                // keeps the label readable (see
                                // DIMMED_FILL_OPACITY; a search miss is
                                // faded further on purpose).
                                color: dimmed
                                  ? "var(--color-un-black)"
                                  : leaf.textColor,
                                textShadow:
                                  leaf.labelHalo && !dimmed
                                    ? LABEL_HALO
                                    : undefined,
                              }}
                            >
                              <span
                                aria-hidden
                                className={cn(
                                  "pointer-events-none absolute inset-0 flex",
                                  segmentOrigin === "bottom"
                                    ? "flex-col-reverse"
                                    : "flex-col",
                                  leaf.onActivate &&
                                    treemapTileFillInteractionClassName,
                                )}
                                style={{
                                  backgroundColor: tileColor,
                                  opacity: searchMiss
                                    ? 0.35
                                    : dimmed
                                      ? DIMMED_FILL_OPACITY
                                      : undefined,
                                }}
                              >
                                {segmentDenominator > 0 &&
                                  visibleSegments.map((segment) => (
                                    <span
                                      key={segment.key}
                                      className="shrink-0 motion-safe:transition-[height,background-color] motion-safe:duration-500 motion-safe:ease-in-out"
                                      style={{
                                        height: `${(segment.value / segmentDenominator) * 100}%`,
                                        backgroundColor: segment.color,
                                      }}
                                    />
                                  ))}
                              </span>
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "pointer-events-none absolute inset-0 z-[1] shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.8)]",
                                  segmentOrigin === "bottom" &&
                                    leaf.borderFraction !== undefined &&
                                    "top-auto",
                                  leaf.onActivate &&
                                    leaf.borderFraction === undefined &&
                                    treemapTileBaseBorderClassName,
                                )}
                                style={{
                                  height: leaf.borderFraction === undefined
                                    ? undefined
                                    : `${Math.max(0, Math.min(1, leaf.borderFraction)) * 100}%`,
                                  boxShadow: leaf.borderColor
                                    ? `inset 0 0 0 ${leaf.borderWidth ?? 1}px ${leaf.borderColor}`
                                    : undefined,
                                }}
                              />
                              {canShowLabel && (
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "pointer-events-none relative z-[2] flex h-full items-end overflow-hidden p-1.5 text-xs leading-tight sm:p-2",
                                    // The shadow lifts light text off the fill;
                                    // it muddies the dark text of a dimmed tile.
                                    !dimmed && "drop-shadow-sm",
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "min-w-0",
                                      compactLeadingLabel
                                        ? "flex items-baseline gap-1"
                                        : "block",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "block min-w-0 font-semibold",
                                        expanded
                                          ? "break-words"
                                          : "truncate",
                                      )}
                                    >
                                      {expanded ? fullName : leaf.label}
                                    </span>
                                    {canShowValue ? (
                                      <span
                                        className={cn(
                                          "block tabular-nums",
                                          compactLeadingLabel
                                            ? "shrink-0"
                                            : "truncate",
                                        )}
                                      >
                                        {leaf.valueLabel ?? formatValue(leaf.value)}
                                      </span>
                                    ) : null}
                                  </span>
                                </span>
                              )}
                              {leaf.onActivate && (
                                <TreemapTileInteractionCue
                                  contrastingFocus={leaf.paleFill}
                                />
                              )}
                              {/* The open item needs no cue: its panel is open. */}
                              {hoverMode === "tile" &&
                                !selected &&
                                (pillTop !== null ? (
                                  <TileOpenPill
                                    label={viewLabels.seeDetails}
                                    top={pillTop}
                                  />
                                ) : arrowTop !== null ? (
                                  <TileArrow
                                    className="absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2"
                                    style={{ top: arrowTop }}
                                  />
                                ) : (
                                  <TileArrow className="absolute end-1.5 top-1.5" />
                                ))}
                              {selected && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 z-30 shadow-[inset_0_0_0_3px_var(--color-un-black),inset_0_0_0_4px_var(--color-un-white)]"
                                />
                              )}
                              <span id={descriptionId} className="sr-only">
                                {description}
                              </span>
                            </Element>
                          );
                          return interactiveTooltip && !leaf.onActivate ? (
                            <SharedTooltip
                              key={leafLayout.key}
                              interactive
                              touch={leaf.onActivate ? "activates" : "toggles"}
                              width={380}
                              content={
                                renderTooltip ? (
                                  renderTooltip(context)
                                ) : (
                                  <DefaultTooltip
                                    context={context}
                                    formatValue={formatValue}
                                  />
                                )
                              }
                            >
                              {tile}
                            </SharedTooltip>
                          ) : (
                            tile
                          );
                        })}
                        {!subgroup.implicit ? (
                          <div
                            aria-hidden
                            className="pointer-events-none absolute z-[5] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.95)]"
                            style={rectStyle(subgroupLayout.rect)}
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              );
            })}
        {magnifiedLeaf && (
          <MagnifiedTile
            leaf={magnifiedLeaf}
            openLabel={
              magnifiedLeaf.opens
                ? viewLabels.magnifiedOpen
                : undefined
            }
          />
        )}
      </div>
      )}
      {sources?.length ? (
        <footer
          className={cn(
            typography.caption,
            "flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-border pt-2",
          )}
        >
          {sourceHeading ? (
            <span className="font-medium text-foreground">{sourceHeading}</span>
          ) : null}
          {sources.map((source, index) => (
            <React.Fragment key={source.key}>
              {index > 0 ? <span aria-hidden>·</span> : null}
              <span className="inline-flex flex-wrap gap-x-1">
                {source.href ? (
                  <a
                    className="text-un-blue-text underline underline-offset-2 hover:decoration-2 focus-visible:ring-2 focus-visible:ring-un-blue/50 focus-visible:outline-none"
                    href={source.href}
                    target={source.openInNewTab ? "_blank" : undefined}
                    rel={
                      source.openInNewTab ? "noopener noreferrer" : undefined
                    }
                  >
                    {source.label}
                    {source.openInNewTab ? (
                      <span className="sr-only"> ({source.newTabLabel})</span>
                    ) : null}
                  </a>
                ) : (
                  <span>{source.label}</span>
                )}
                {source.description ? <span>{source.description}</span> : null}
              </span>
            </React.Fragment>
          ))}
        </footer>
      ) : null}
      {activeTooltip && (
        <Tooltip target={activeTooltip.target}>{activeTooltip.content}</Tooltip>
      )}
      {canZoom && (
        <p className="sr-only" aria-live="polite">
          {zoomAnnouncement}
        </p>
      )}
    </ChartFrame>
  );
}
