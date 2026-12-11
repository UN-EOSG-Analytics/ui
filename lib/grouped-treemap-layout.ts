export interface TreemapRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TreemapLayoutLeaf {
  key: string;
  value: number;
}

export interface TreemapLayoutSubgroup {
  key: string;
  leaves: readonly TreemapLayoutLeaf[];
}

export interface TreemapLayoutRow {
  key: string;
  subgroups: readonly TreemapLayoutSubgroup[];
}

export interface GroupedTreemapLayoutOptions {
  /** Sort rows by value (default), or preserve the caller's semantic order. */
  rowOrder?: "value-desc" | "input";
  /** Pack consecutive input rows into bands, minimizing skinny rectangles. */
  orderedBands?: boolean;
  /** Prefer individual ordered rows, merging neighbors below this pixel height. */
  minBandHeight?: number;
  /** Secretariat Overview preserves semantic subgroup order by default. */
  subgroupOrder?: "value-desc" | "input";
  /** Pixel override. The canonical default is 0.4% of plot height. */
  rowGap?: number;
  subgroupGap?: number;
  leafGap?: number;
  /** Optional reserved pixel height. Canonical labels overlay the tiles. */
  rowLabelHeight?: number;
  /** Consolidate at least two short trailing rows into one horizontal band. */
  consolidateSmallRows?: boolean;
  /** Pixel override. The canonical default is 5% of plot height. */
  smallRowThreshold?: number;
  /**
   * Pixel height of a label band above each row. Rows are laid out on net
   * area, so the tiles keep areas in proportion to their values. Rows that sit
   * side by side (ordered bands) share one band strip.
   */
  rowBandHeight?: number;
  /**
   * Banded value order only: when the tiles of a row would be shorter than
   * this, that row and all smaller rows merge into one "other" row. Defaults
   * to 28 pixels. A single small row is never merged.
   */
  minRowContentHeight?: number;
}

/** Key of the row that holds merged small rows in a banded layout. */
export const OTHER_ROWS_KEY = "__other-rows";

export interface GroupedTreemapLeafLayout extends TreemapLayoutLeaf {
  rect: TreemapRect;
}

export interface GroupedTreemapSubgroupLayout {
  key: string;
  /** Banded layouts: key of the input row that owns this subgroup. */
  rowKey?: string;
  value: number;
  rect: TreemapRect;
  leaves: GroupedTreemapLeafLayout[];
}

export interface GroupedTreemapRowLayout {
  key: string;
  value: number;
  rect: TreemapRect;
  /** Banded layouts: the label band at the top of `rect`. */
  band?: TreemapRect;
  /** Banded layouts: input row keys merged into the other row. */
  memberKeys?: string[];
  subgroups: GroupedTreemapSubgroupLayout[];
}

const DEFAULT_OPTIONS: Required<GroupedTreemapLayoutOptions> = {
  rowOrder: "value-desc",
  orderedBands: false,
  minBandHeight: 0,
  subgroupOrder: "input",
  rowGap: 0,
  subgroupGap: 0,
  leafGap: 0,
  rowLabelHeight: 0,
  consolidateSmallRows: true,
  smallRowThreshold: 0,
  rowBandHeight: 0,
  minRowContentHeight: 28,
};

function finiteNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function finiteNonNegativeOption(
  value: number | undefined,
  fallback: number,
): number {
  return Number.isFinite(value) && value != null && value >= 0
    ? value
    : fallback;
}

function cleanRect(rect: TreemapRect): TreemapRect {
  return {
    x: Number.isFinite(rect.x) ? rect.x : 0,
    y: Number.isFinite(rect.y) ? rect.y : 0,
    width: Math.max(0, Number.isFinite(rect.width) ? rect.width : 0),
    height: Math.max(0, Number.isFinite(rect.height) ? rect.height : 0),
  };
}

function inset(rect: TreemapRect, top: number): TreemapRect {
  const safeTop = Math.min(Math.max(0, top), rect.height);
  return cleanRect({
    x: rect.x,
    y: rect.y + safeTop,
    width: rect.width,
    height: rect.height - safeTop,
  });
}

function stableValueOrder<T extends { key: string; value: number }>(
  items: readonly T[],
): T[] {
  return items
    .filter((item) => finiteNonNegative(item.value) > 0)
    .map((item) => ({ item, value: finiteNonNegative(item.value) }))
    .sort((a, b) => b.value - a.value || a.item.key.localeCompare(b.item.key))
    .map(({ item }) => item);
}

/**
 * Deterministic dense subdivision copied from Secretariat Overview: cross the
 * cumulative half-value, then split horizontally unless the box is narrow.
 */
export function layoutBalancedTreemap<T extends { key: string; value: number }>(
  items: readonly T[],
  bounds: TreemapRect,
  gap = 0,
  order: "value-desc" | "input" = "value-desc",
): Array<T & { rect: TreemapRect }> {
  const ordered =
    order === "input"
      ? items.filter((item) => finiteNonNegative(item.value) > 0)
      : stableValueOrder(items);
  const safeBounds = cleanRect(bounds);

  function recurse(
    nodes: readonly T[],
    rect: TreemapRect,
  ): Array<T & { rect: TreemapRect }> {
    if (nodes.length === 0 || rect.width <= 0 || rect.height <= 0) return [];
    if (nodes.length === 1) return [{ ...nodes[0], rect: cleanRect(rect) }];

    const total = nodes.reduce(
      (sum, node) => sum + finiteNonNegative(node.value),
      0,
    );
    if (total <= 0) return [];

    let splitIndex = 0;
    let running = 0;
    for (let index = 0; index < nodes.length; index += 1) {
      running += finiteNonNegative(nodes[index].value);
      if (running >= total / 2) {
        splitIndex = index + 1;
        break;
      }
    }
    splitIndex = Math.max(1, Math.min(splitIndex, nodes.length - 1));

    const first = nodes.slice(0, splitIndex);
    const second = nodes.slice(splitIndex);
    const firstValue = first.reduce(
      (sum, node) => sum + finiteNonNegative(node.value),
      0,
    );
    const ratio = Math.min(1, Math.max(0, firstValue / total));
    const splitVertically = rect.height > 0 && rect.width / rect.height <= 0.7;
    if (!splitVertically) {
      const safeGap = Math.min(finiteNonNegativeOption(gap, 0), rect.width);
      const firstWidth = Math.max(0, rect.width * ratio - safeGap / 2);
      return [
        ...recurse(first, { ...rect, width: firstWidth }),
        ...recurse(second, {
          x: rect.x + firstWidth + safeGap,
          y: rect.y,
          width: Math.max(0, rect.width - firstWidth - safeGap),
          height: rect.height,
        }),
      ];
    }

    const safeGap = Math.min(finiteNonNegativeOption(gap, 0), rect.height);
    const firstHeight = Math.max(0, rect.height * ratio - safeGap / 2);
    return [
      ...recurse(first, { ...rect, height: firstHeight }),
      ...recurse(second, {
        x: rect.x,
        y: rect.y + firstHeight + safeGap,
        width: rect.width,
        height: Math.max(0, rect.height - firstHeight - safeGap),
      }),
    ];
  }

  return recurse(ordered, safeBounds);
}

/** Secretariat Overview's grouped bottom block uses longest-side splitting. */
function layoutCanonicalGroupBlock<T extends { key: string; value: number }>(
  items: readonly T[],
  bounds: TreemapRect,
  gap: number,
): Array<T & { rect: TreemapRect }> {
  const ordered = stableValueOrder(items);

  function recurse(
    nodes: readonly T[],
    rect: TreemapRect,
  ): Array<T & { rect: TreemapRect }> {
    if (nodes.length === 0 || rect.width <= 0 || rect.height <= 0) return [];
    if (nodes.length === 1) return [{ ...nodes[0], rect: cleanRect(rect) }];
    const total = nodes.reduce(
      (sum, node) => sum + finiteNonNegative(node.value),
      0,
    );
    let running = 0;
    let splitIndex = 0;
    for (let index = 0; index < nodes.length; index += 1) {
      running += finiteNonNegative(nodes[index].value);
      if (running >= total / 2) {
        splitIndex = index + 1;
        break;
      }
    }
    splitIndex = Math.max(1, Math.min(splitIndex, nodes.length - 1));
    const first = nodes.slice(0, splitIndex);
    const second = nodes.slice(splitIndex);
    const firstValue = first.reduce(
      (sum, node) => sum + finiteNonNegative(node.value),
      0,
    );
    const ratio = firstValue / total;

    if (rect.width >= rect.height) {
      const safeGap = Math.min(gap, rect.width);
      const firstWidth = Math.max(0, rect.width * ratio - safeGap / 2);
      return [
        ...recurse(first, { ...rect, width: firstWidth }),
        ...recurse(second, {
          x: rect.x + firstWidth + safeGap,
          y: rect.y,
          width: Math.max(0, rect.width - firstWidth - safeGap),
          height: rect.height,
        }),
      ];
    }
    const safeGap = Math.min(gap, rect.height);
    const firstHeight = Math.max(0, rect.height * ratio - safeGap / 2);
    return [
      ...recurse(first, { ...rect, height: firstHeight }),
      ...recurse(second, {
        x: rect.x,
        y: rect.y + firstHeight + safeGap,
        width: rect.width,
        height: Math.max(0, rect.height - firstHeight - safeGap),
      }),
    ];
  }

  return recurse(ordered, cleanRect(bounds));
}

function horizontalSlices<T extends { key: string; value: number }>(
  items: readonly T[],
  rect: TreemapRect,
  gap: number,
  order: "value-desc" | "input",
): Array<T & { rect: TreemapRect }> {
  const ordered =
    order === "input"
      ? items.filter((item) => finiteNonNegative(item.value) > 0)
      : stableValueOrder(items);
  const total = ordered.reduce(
    (sum, item) => sum + finiteNonNegative(item.value),
    0,
  );
  const safeGap =
    ordered.length > 1
      ? Math.min(
          finiteNonNegativeOption(gap, 0),
          rect.width / (ordered.length - 1),
        )
      : 0;
  const available = Math.max(
    0,
    rect.width - Math.max(0, ordered.length - 1) * safeGap,
  );
  let x = rect.x;
  return ordered.map((item, index) => {
    const width =
      index === ordered.length - 1
        ? Math.max(0, rect.x + rect.width - x)
        : available * (finiteNonNegative(item.value) / total);
    const result = {
      ...item,
      rect: cleanRect({ x, y: rect.y, width, height: rect.height }),
    };
    x += width + safeGap;
    return result;
  });
}

/**
 * Lay out rows first, then balanced-binary subgroups and leaves. Invalid and
 * non-positive leaves are intentionally omitted; all totals are derived from
 * the remaining descendants rather than trusted from callers.
 */
export function layoutGroupedTreemap(
  rows: readonly TreemapLayoutRow[],
  bounds: TreemapRect,
  options: GroupedTreemapLayoutOptions = {},
): GroupedTreemapRowLayout[] {
  const settings: Required<GroupedTreemapLayoutOptions> = {
    rowOrder: options.rowOrder === "input" ? "input" : DEFAULT_OPTIONS.rowOrder,
    orderedBands: options.orderedBands ?? false,
    minBandHeight: finiteNonNegativeOption(options.minBandHeight, 0),
    subgroupOrder:
      options.subgroupOrder === "value-desc"
        ? "value-desc"
        : DEFAULT_OPTIONS.subgroupOrder,
    rowGap: finiteNonNegativeOption(options.rowGap, DEFAULT_OPTIONS.rowGap),
    subgroupGap: finiteNonNegativeOption(
      options.subgroupGap,
      DEFAULT_OPTIONS.subgroupGap,
    ),
    leafGap: finiteNonNegativeOption(options.leafGap, DEFAULT_OPTIONS.leafGap),
    rowLabelHeight: finiteNonNegativeOption(
      options.rowLabelHeight,
      DEFAULT_OPTIONS.rowLabelHeight,
    ),
    consolidateSmallRows:
      options.consolidateSmallRows ?? DEFAULT_OPTIONS.consolidateSmallRows,
    smallRowThreshold: finiteNonNegativeOption(
      options.smallRowThreshold,
      DEFAULT_OPTIONS.smallRowThreshold,
    ),
    rowBandHeight: finiteNonNegativeOption(
      options.rowBandHeight,
      DEFAULT_OPTIONS.rowBandHeight,
    ),
    minRowContentHeight: finiteNonNegativeOption(
      options.minRowContentHeight,
      DEFAULT_OPTIONS.minRowContentHeight,
    ),
  };
  const normalizedRows = rows.map((row) => {
    const subgroups = row.subgroups
      .map((subgroup) => {
        const leaves = stableValueOrder(
          subgroup.leaves.map((leaf) => ({
            ...leaf,
            value: finiteNonNegative(leaf.value),
          })),
        );
        return {
          key: subgroup.key,
          leaves,
          value: leaves.reduce((sum, leaf) => sum + leaf.value, 0),
        };
      })
      .filter((subgroup) => subgroup.value > 0);
    return {
      key: row.key,
      subgroups,
      value: subgroups.reduce((sum, subgroup) => sum + subgroup.value, 0),
    };
  });
  const orderedRows =
    settings.rowOrder === "input"
      ? normalizedRows.filter((row) => row.value > 0)
      : stableValueOrder(normalizedRows);
  const safeBounds = cleanRect(bounds);
  const total = orderedRows.reduce((sum, row) => sum + row.value, 0);
  if (total <= 0 || safeBounds.width <= 0 || safeBounds.height <= 0) return [];
  if (settings.rowBandHeight > 0) {
    return layoutBandedRows(orderedRows, safeBounds, settings, {
      rowGap:
        options.rowGap == null ? safeBounds.height * 0.004 : settings.rowGap,
    });
  }

  // Secretariat Overview lays out in a square 0–100 coordinate system and
  // then applies the resulting percentages to the responsive plot.
  const virtualBounds: TreemapRect = { x: 0, y: 0, width: 100, height: 100 };
  const rowGap =
    options.rowGap == null
      ? 0.4
      : (settings.rowGap / safeBounds.height) * virtualBounds.height;
  const smallRowThreshold =
    options.smallRowThreshold == null
      ? 5
      : (settings.smallRowThreshold / safeBounds.height) * virtualBounds.height;
  const rowLabelHeight =
    (settings.rowLabelHeight / safeBounds.height) * virtualBounds.height;
  const subgroupGap =
    (settings.subgroupGap / Math.min(safeBounds.width, safeBounds.height)) *
    100;
  const leafGap =
    (settings.leafGap / Math.min(safeBounds.width, safeBounds.height)) * 100;

  const nominalHeight = (row: (typeof orderedRows)[number]) =>
    virtualBounds.height * (row.value / total);
  let y = virtualBounds.y;
  const rowRects: Array<(typeof orderedRows)[number] & { rect: TreemapRect }> =
    [];

  if (settings.rowOrder === "input" && settings.orderedBands) {
    const count = orderedRows.length;
    const breaks = Array<number>(count).fill(count);
    if (settings.minBandHeight > 0) {
      // Keep standalone rows whenever possible; only merge contiguous neighbors.
      // Reserve the full gap so an interior band's visible height meets the target.
      const minimumValue =
        ((settings.minBandHeight + (rowGap / 100) * safeBounds.height) /
          safeBounds.height) *
        total;
      const bands: Array<{ start: number; end: number }> = [];
      for (let start = 0; start < count; ) {
        let end = start;
        let value = 0;
        do {
          value += orderedRows[end].value;
          end += 1;
        } while (end < count && value < minimumValue);
        if (value < minimumValue && bands.length > 0) {
          bands[bands.length - 1].end = end;
        } else {
          bands.push({ start, end });
        }
        start = end;
      }
      for (const band of bands) breaks[band.start] = band.end;
    } else {
      // Default ordered layout optimizes on-screen aspect ratios.
      const costs = Array<number>(count + 1).fill(Infinity);
      costs[count] = 0;
      for (let start = count - 1; start >= 0; start--) {
        let bandValue = 0;
        for (let end = start; end < count; end++) {
          bandValue += orderedRows[end].value;
          const bandHeight = (bandValue / total) * safeBounds.height;
          let cost = costs[end + 1];
          for (let index = start; index <= end; index++) {
            const width =
              (orderedRows[index].value / bandValue) * safeBounds.width;
            cost += Math.log(width / bandHeight) ** 2;
          }
          if (cost < costs[start]) {
            costs[start] = cost;
            breaks[start] = end + 1;
          }
        }
      }
    }
    const gapX = (rowGap * safeBounds.height) / safeBounds.width;
    for (let start = 0; start < count; ) {
      const end = breaks[start];
      const band = orderedRows.slice(start, end);
      const bandValue = band.reduce((sum, row) => sum + row.value, 0);
      const bandHeight = (bandValue / total) * 100;
      let x = 0;
      band.forEach((row, index) => {
        const width = (row.value / bandValue) * 100;
        const leftInset = index > 0 ? gapX / 2 : 0;
        const rightInset = index < band.length - 1 ? gapX / 2 : 0;
        const topInset = start > 0 ? rowGap / 2 : 0;
        const bottomInset = end < count ? rowGap / 2 : 0;
        rowRects.push({
          ...row,
          rect: cleanRect({
            x: x + leftInset,
            y: y + topInset,
            width: Math.max(0, width - leftInset - rightInset),
            height: Math.max(0, bandHeight - topInset - bottomInset),
          }),
        });
        x += width;
      });
      y += bandHeight;
      start = end;
    }
  } else if (
    settings.rowOrder === "value-desc" &&
    settings.consolidateSmallRows
  ) {
    const regularRows = orderedRows.filter(
      (row) => nominalHeight(row) >= smallRowThreshold,
    );
    const smallRows = orderedRows.filter(
      (row) => nominalHeight(row) < smallRowThreshold,
    );
    regularRows.slice(0, -1).forEach((row) => {
      const share = (row.value / total) * virtualBounds.height;
      rowRects.push({
        ...row,
        rect: cleanRect({
          x: 0,
          y,
          width: 100,
          height: Math.max(0, share - rowGap),
        }),
      });
      y += share;
    });
    const bandRows = [...regularRows.slice(-1), ...smallRows];
    const bandValue = bandRows.reduce((sum, row) => sum + row.value, 0);
    if (bandRows.length > 0) {
      rowRects.push(
        ...layoutCanonicalGroupBlock(
          bandRows,
          {
            x: 0,
            y,
            width: 100,
            height: Math.max(0, (bandValue / total) * 100 - rowGap),
          },
          0.15,
        ),
      );
    }
  } else {
    let firstSmall = orderedRows.length;
    while (
      firstSmall > 0 &&
      nominalHeight(orderedRows[firstSmall - 1]) < smallRowThreshold
    ) {
      firstSmall -= 1;
    }
    const shouldConsolidate =
      settings.consolidateSmallRows &&
      firstSmall < orderedRows.length &&
      orderedRows.length - firstSmall >= 2;
    const regularRows = shouldConsolidate
      ? orderedRows.slice(0, firstSmall)
      : orderedRows;
    const smallRows = shouldConsolidate ? orderedRows.slice(firstSmall) : [];
    regularRows.forEach((row) => {
      const share = (row.value / total) * 100;
      rowRects.push({
        ...row,
        rect: cleanRect({
          x: 0,
          y,
          width: 100,
          height: Math.max(0, share - rowGap),
        }),
      });
      y += share;
    });
    if (smallRows.length > 0) {
      const bandValue = smallRows.reduce((sum, row) => sum + row.value, 0);
      rowRects.push(
        ...horizontalSlices(
          smallRows,
          {
            x: 0,
            y,
            width: 100,
            height: Math.max(0, (bandValue / total) * 100 - rowGap),
          },
          rowGap,
          "input",
        ),
      );
    }
  }

  const scaleRect = (rect: TreemapRect): TreemapRect =>
    cleanRect({
      x: safeBounds.x + (rect.x / 100) * safeBounds.width,
      y: safeBounds.y + (rect.y / 100) * safeBounds.height,
      width: (rect.width / 100) * safeBounds.width,
      height: (rect.height / 100) * safeBounds.height,
    });

  return rowRects.map((row) => {
    const contentRect = inset(
      row.rect,
      Math.min(rowLabelHeight, row.rect.height * 0.35),
    );
    const subgroupRects = layoutBalancedTreemap(
      row.subgroups,
      contentRect,
      subgroupGap,
      settings.subgroupOrder,
    );
    return {
      key: row.key,
      value: row.value,
      rect: scaleRect(row.rect),
      subgroups: subgroupRects.map((subgroup) => ({
        key: subgroup.key,
        value: subgroup.value,
        rect: scaleRect(subgroup.rect),
        leaves: layoutBalancedTreemap(
          subgroup.leaves,
          subgroup.rect,
          leafGap,
        ).map((leaf) => ({
          ...leaf,
          rect: scaleRect(leaf.rect),
        })),
      })),
    };
  });
}

interface BandedRow {
  key: string;
  value: number;
  memberKeys?: string[];
  subgroups: Array<{
    key: string;
    rowKey: string;
    value: number;
    leaves: TreemapLayoutLeaf[];
  }>;
}

/**
 * Choose how many rows (largest first, `values` in descending order) keep
 * their own band. The trailing rows whose tiles would be shorter than
 * `minContent` merge into one other row. A single short row is never merged,
 * and a row tall enough on its own is never merged.
 */
export function chooseSeparateRowCount(
  values: readonly number[],
  height: number,
  bandHeight: number,
  rowGap: number,
  minContent: number,
): number {
  const count = values.length;
  const total = values.reduce((sum, value) => sum + value, 0);
  if (count === 0 || total <= 0) return count;
  for (let kept = count; kept > 1; kept -= 1) {
    if (count - kept === 1) continue;
    const strips = kept === count ? count : kept + 1;
    const net = height - strips * bandHeight - (strips - 1) * rowGap;
    // With no merge, the last row may stay short: it is a single row.
    const shortest = kept === count ? count - 2 : kept - 1;
    if (shortest < 0 || (values[shortest] / total) * net >= minContent)
      return kept;
  }
  return Math.min(1, count);
}

/** Group consecutive input rows into horizontal strips. */
function orderedStrips(
  rows: readonly BandedRow[],
  height: number,
  width: number,
  settings: Required<GroupedTreemapLayoutOptions>,
  rowGap: number,
): BandedRow[][] {
  const count = rows.length;
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  // Pessimistic net height: one band per row.
  const net = Math.max(1, height - count * (settings.rowBandHeight + rowGap));
  const strips: BandedRow[][] = [];
  if (settings.minBandHeight > 0) {
    const minimumValue = ((settings.minBandHeight + rowGap) / net) * total;
    const bands: Array<{ start: number; end: number }> = [];
    for (let start = 0; start < count; ) {
      let end = start;
      let value = 0;
      do {
        value += rows[end].value;
        end += 1;
      } while (end < count && value < minimumValue);
      if (value < minimumValue && bands.length > 0) {
        bands[bands.length - 1].end = end;
      } else {
        bands.push({ start, end });
      }
      start = end;
    }
    for (const band of bands) strips.push(rows.slice(band.start, band.end));
    return strips;
  }
  const breaks = Array<number>(count).fill(count);
  const costs = Array<number>(count + 1).fill(Infinity);
  costs[count] = 0;
  for (let start = count - 1; start >= 0; start--) {
    let bandValue = 0;
    for (let end = start; end < count; end++) {
      bandValue += rows[end].value;
      const bandHeight = (bandValue / total) * net;
      let cost = costs[end + 1];
      for (let index = start; index <= end; index++) {
        const rowWidth = (rows[index].value / bandValue) * width;
        cost += Math.log(rowWidth / bandHeight) ** 2;
      }
      if (cost < costs[start]) {
        costs[start] = cost;
        breaks[start] = end + 1;
      }
    }
  }
  for (let start = 0; start < count; start = breaks[start]) {
    strips.push(rows.slice(start, breaks[start]));
  }
  return strips;
}

/**
 * Banded layout in pixels: each strip gets a label band of fixed height, and
 * the remaining (net) height is shared by value. So every tile's area is in
 * proportion to its value, apart from gaps.
 */
function layoutBandedRows(
  orderedRows: ReadonlyArray<{
    key: string;
    value: number;
    subgroups: ReadonlyArray<{
      key: string;
      value: number;
      leaves: TreemapLayoutLeaf[];
    }>;
  }>,
  bounds: TreemapRect,
  settings: Required<GroupedTreemapLayoutOptions>,
  { rowGap }: { rowGap: number },
): GroupedTreemapRowLayout[] {
  const bandHeight = settings.rowBandHeight;
  const total = orderedRows.reduce((sum, row) => sum + row.value, 0);
  let rows: BandedRow[] = orderedRows.map((row) => ({
    key: row.key,
    value: row.value,
    subgroups: row.subgroups.map((subgroup) => ({
      ...subgroup,
      rowKey: row.key,
    })),
  }));

  let strips: BandedRow[][];
  if (settings.rowOrder === "value-desc") {
    const kept = chooseSeparateRowCount(
      rows.map((row) => row.value),
      bounds.height,
      bandHeight,
      rowGap,
      settings.minRowContentHeight,
    );
    if (kept < rows.length) {
      const merged = rows.slice(kept);
      rows = [
        ...rows.slice(0, kept),
        {
          key: OTHER_ROWS_KEY,
          value: merged.reduce((sum, row) => sum + row.value, 0),
          memberKeys: merged.map((row) => row.key),
          subgroups: merged.flatMap((row) => row.subgroups),
        },
      ];
    }
    strips = rows.map((row) => [row]);
  } else if (settings.orderedBands) {
    strips = orderedStrips(
      rows,
      bounds.height,
      bounds.width,
      settings,
      rowGap,
    );
  } else {
    strips = rows.map((row) => [row]);
  }

  const gap = Math.min(
    rowGap,
    strips.length > 1 ? bounds.height / (strips.length * 4) : 0,
  );
  const net = Math.max(
    0,
    bounds.height - strips.length * bandHeight - (strips.length - 1) * gap,
  );
  const result: GroupedTreemapRowLayout[] = [];
  let y = bounds.y;
  strips.forEach((strip, stripIndex) => {
    const stripValue = strip.reduce((sum, row) => sum + row.value, 0);
    const contentHeight =
      stripIndex === strips.length - 1
        ? Math.max(0, bounds.y + bounds.height - y - bandHeight)
        : (stripValue / total) * net;
    const gapX =
      strip.length > 1 ? Math.min(gap, bounds.width / (strip.length * 4)) : 0;
    const available = bounds.width - (strip.length - 1) * gapX;
    let x = bounds.x;
    strip.forEach((row, index) => {
      const width =
        index === strip.length - 1
          ? Math.max(0, bounds.x + bounds.width - x)
          : (row.value / stripValue) * available;
      const band = cleanRect({ x, y, width, height: bandHeight });
      const content = cleanRect({
        x,
        y: y + bandHeight,
        width,
        height: contentHeight,
      });
      const subgroupRects = layoutBalancedTreemap(
        row.subgroups,
        content,
        settings.subgroupGap,
        settings.subgroupOrder,
      );
      result.push({
        key: row.key,
        value: row.value,
        rect: cleanRect({ x, y, width, height: bandHeight + contentHeight }),
        band,
        ...(row.memberKeys ? { memberKeys: row.memberKeys } : {}),
        subgroups: subgroupRects.map((subgroup) => ({
          key: subgroup.key,
          rowKey: subgroup.rowKey,
          value: subgroup.value,
          rect: subgroup.rect,
          leaves: layoutBalancedTreemap(
            subgroup.leaves,
            subgroup.rect,
            settings.leafGap,
          ),
        })),
      });
      x += width + gapX;
    });
    y += bandHeight + contentHeight + gap;
  });
  return result;
}

/**
 * Share of the drawn tile area that is not where the values put it:
 * half the sum, over all leaves, of |area share − value share|. 0 is exact;
 * 0.02 means 2 % of the tile area is misallocated.
 */
export function treemapAreaError(
  rows: readonly GroupedTreemapRowLayout[],
): number {
  const leaves = rows.flatMap((row) =>
    row.subgroups.flatMap((subgroup) => subgroup.leaves),
  );
  const area = leaves.reduce(
    (sum, leaf) => sum + leaf.rect.width * leaf.rect.height,
    0,
  );
  const value = leaves.reduce((sum, leaf) => sum + leaf.value, 0);
  if (area <= 0 || value <= 0) return 0;
  return (
    leaves.reduce(
      (sum, leaf) =>
        sum +
        Math.abs((leaf.rect.width * leaf.rect.height) / area - leaf.value / value),
      0,
    ) / 2
  );
}

export interface TreemapZoomStep {
  /** A row key, or `OTHER_ROWS_KEY` for the merged small rows. */
  key: string;
  /** Input row keys inside this step. */
  rowKeys: string[];
}

export interface ResolvedTreemapZoom {
  /** The part of the requested path that is valid for these rows and bounds. */
  path: string[];
  steps: TreemapZoomStep[];
  /** Input row keys drawn at the zoomed level (all rows when not zoomed). */
  rowKeys: string[];
  /** Layout of the zoomed level in `zoomedBounds` (or `bounds` at the top). */
  layout: GroupedTreemapRowLayout[];
}

/**
 * Zoom into one group of a grouped treemap. `path` lists the steps from the
 * top: a row key shows only that row (the last step); `OTHER_ROWS_KEY` shows
 * the rows that the level above merged into its "other" row, which can again
 * merge their own small rows. Steps that do not exist at this size (after a
 * resize, a search or a new year) end the path: the result is the deepest
 * valid level. The top level is laid out in `bounds`, every zoomed level in
 * `zoomedBounds` (the plot less the breadcrumb strip). Tile areas inside the
 * zoomed level follow the values, as on the top level.
 */
export function resolveTreemapZoom(
  rows: readonly TreemapLayoutRow[],
  bounds: TreemapRect,
  zoomedBounds: TreemapRect,
  options: GroupedTreemapLayoutOptions,
  path: readonly string[],
): ResolvedTreemapZoom {
  const positive = (row: TreemapLayoutRow) =>
    row.subgroups.some((subgroup) =>
      subgroup.leaves.some((leaf) => finiteNonNegative(leaf.value) > 0),
    );
  let current = rows.filter(positive);
  const steps: TreemapZoomStep[] = [];
  for (const key of path) {
    if (key === OTHER_ROWS_KEY) {
      const level = layoutGroupedTreemap(
        current,
        steps.length === 0 ? bounds : zoomedBounds,
        options,
      );
      const members = level.find((row) => row.key === OTHER_ROWS_KEY)
        ?.memberKeys;
      if (!members?.length) break;
      const inside = new Set(members);
      current = current.filter((row) => inside.has(row.key));
      steps.push({ key, rowKeys: current.map((row) => row.key) });
      continue;
    }
    const row = current.find((candidate) => candidate.key === key);
    if (!row || current.length === 1) break;
    current = [row];
    steps.push({ key, rowKeys: [key] });
    break;
  }
  return {
    path: steps.map((step) => step.key),
    steps,
    rowKeys: current.map((row) => row.key),
    layout: layoutGroupedTreemap(
      current,
      steps.length === 0 ? bounds : zoomedBounds,
      options,
    ),
  };
}
