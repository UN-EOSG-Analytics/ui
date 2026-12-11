"use client";
import { typography } from "../lib/typography";
import { cn } from "../lib/utils";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useId, type ReactNode } from "react";
import { layoutSankey, columnPosition, ribbon, selectionKey as flowSelectionKey,
  type SankeySelection as FlowSelection, type SankeyGraph as FlowGraph, type SankeyNode } from "../lib/sankey";
export interface SankeyDiagramProps {
  graph: FlowGraph; columnControls: readonly ReactNode[];
  columnNotes?: readonly ReactNode[];
  ariaLabel: string; selectionLabel: string; clearLabel: string;
  formatValue: (value: number) => string;
  describeNode: (id: string) => string;
  describeLink: (source: string, target: string, value: number, within?: FlowSelection) => string;
  renderDetails: (selection: FlowSelection, compact: boolean, within?: FlowSelection) => ReactNode;
  /** Replace the inline pinned panel, for example with a product-owned sidebar. */
  renderSelection?: (selection: FlowSelection, onClear: () => void) => ReactNode;
  /** Idle ribbon opacity; matching ribbons retain this opacity during selection. */
  linkOpacity?: number;
  /** Horizontal space between ribbons and their source/destination bars. */
  linkGap?: number;
  /** Wrap node labels and fit the viewport to the chart and its controls. */
  wrapLabels?: boolean;
  responsiveControls?: boolean;
  /** Show pointer tooltips and native SVG title tooltips. */
  showTooltips?: boolean;
  /** Space for full, wrapped labels after the final column, in SVG units. */
  endLabelWidth?: number;
  highlightedValue?: (selection: FlowSelection, source: string, target: string) => number;
  /**
   * Maximum height in CSS pixels of the column controls and the diagram
   * together. The flows get thinner until the diagram fits; text keeps its
   * size, so many labelled nodes can still need more.
   */
  maxHeight?: number;
  /** Accessible names of the column scroll buttons and the scrollable area. */
  scrollLabels?: { previous?: string; next?: string; area?: string };
  /** Previous / Next column buttons above a diagram that scrolls sideways. Default true. */
  columnNavigation?: boolean;
}
export function SankeyDiagram({
  graph, columnControls, columnNotes, ariaLabel, selectionLabel, clearLabel,
  formatValue: formatBudget, describeNode: nodeDescription, describeLink,
  renderDetails, renderSelection, highlightedValue, linkOpacity, linkGap = 0, endLabelWidth, wrapLabels = false, responsiveControls = false, showTooltips = true, maxHeight, scrollLabels, columnNavigation = true,
}: SankeyDiagramProps) {
  const firstColumn = Math.min(...graph.nodes.map(node => node.column));
  const lastColumn = Math.max(...graph.nodes.map(node => node.column));
  const defaultWidth = wrapLabels
    ? columnPosition(0, columnControls.length) + columnPosition(columnControls.length - 1, columnControls.length) + 40
    : Math.max(1200, columnPosition(columnControls.length - 1, columnControls.length) + 48 + (endLabelWidth ?? 0) + 24);
  const scroller = useRef<HTMLDivElement>(null);
  const scrollerId = useId();
  const columns = [...new Set(graph.nodes.map((node) => node.column))].sort((a, b) => a - b);
  const columnCount = columns.length;
  const [scrollPosition, setScrollPosition] = useState(0);
  const [canScroll, setCanScroll] = useState(false);
  const lastPosition = Math.max(0, columnCount - 1);
  const progress = scrollPosition * lastPosition;
  const activeColumn = Math.round(progress);
  const atStart = scrollPosition <= 0.01;
  const atEnd = scrollPosition >= 0.99;
  const scrollColumn = (step: -1 | 1) => {
    const element = scroller.current;
    if (!element || !lastPosition || (step < 0 ? atStart : atEnd)) return;
    const next = step < 0
      ? Math.max(0, Math.ceil(progress - 0.02) - 1)
      : Math.min(lastPosition, Math.floor(progress + 0.02) + 1);
    const distance = element.scrollWidth - element.clientWidth;
    element.scrollLeft = distance * next / lastPosition;
  };
  const svgRef = useRef<SVGSVGElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = scroller.current;
    const container = containerRef.current;
    if (!responsiveControls || !element || !container) return;
    const measure = () => {
      const distance = element.scrollWidth - element.clientWidth;
      setCanScroll(distance > 1);
      setScrollPosition(distance > 1 ? element.scrollLeft / distance : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(container);
    return () => observer.disconnect();
  }, [responsiveControls]);
  const [viewport, setViewport] = useState<{ graph: FlowGraph; x: number; width: number } | null>(null);
  const currentViewport = wrapLabels && viewport?.graph === graph ? viewport : null;
  const viewX = currentViewport?.x ?? 0;
  const chartWidth = currentViewport?.width ?? defaultWidth;
  const labels = useMemo(() => new Map(graph.nodes.map(node => {
    // Bound label wrapping independently of the viewport and empty column slots.
    const width = wrapLabels
      ? columnPosition(0, columnControls.length) - 24
      : node.column === lastColumn ? endLabelWidth : undefined;
    return [node.id, width
      // About 6.5 units per character at 12px labels.
      ? wrapLabel(node.label, Math.max(1, Math.floor(width / 6.5)))
      : [node.label.length > 26 ? `${node.label.slice(0, 24)}…` : node.label]];
  })), [graph, columnControls.length, lastColumn, wrapLabels, endLabelWidth]);
  // CSS pixels per SVG unit and the height of the column controls.
  const [fit, setFit] = useState<{ pixelsPerUnit: number; controls: number } | null>(null);
  useLayoutEffect(() => {
    if (!maxHeight) return;
    const container = containerRef.current;
    const controls = controlsRef.current;
    if (!container || !controls) return;
    const measure = () => {
      if (!container.clientWidth) return;
      const next = {
        pixelsPerUnit: container.clientWidth / chartWidth,
        controls: controls.offsetHeight,
      };
      setFit((previous) =>
        previous &&
        Math.abs(previous.pixelsPerUnit - next.pixelsPerUnit) < 0.005 &&
        previous.controls === next.controls
          ? previous
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(controls);
    return () => observer.disconnect();
  }, [maxHeight, chartWidth]);
  const layout = useMemo(() => {
    const minimum = (node: SankeyNode) => labels.get(node.id)!.length * 14 + 12;
    let flowHeight = 640;
    let result = layoutSankey(graph, columnControls.length, minimum, flowHeight);
    if (!maxHeight || !fit) return result;
    const limit = (maxHeight - fit.controls) / fit.pixelsPerUnit;
    // Thinner flows also shrink the tallest column; a few steps converge.
    for (let step = 0; step < 6 && result.height > limit + 1 && flowHeight > 120; step++) {
      flowHeight = Math.max(120, flowHeight - (result.height - limit));
      result = layoutSankey(graph, columnControls.length, minimum, flowHeight);
    }
    return result;
  }, [graph, columnControls.length, labels, maxHeight, fit]);
  const focusColumn = () => {
    const nodes = layout.nodes.filter((node) => node.column === columns[activeColumn]);
    const top = nodes.sort((a, b) => a.y - b.y)[0];
    if (top) document.getElementById(`${scrollerId}-${top.id}`)?.focus();
  };
  useLayoutEffect(() => {
    if (!wrapLabels) return;
    const svg = svgRef.current;
    const controls = controlsRef.current;
    const container = containerRef.current;
    if (!svg || !controls || !container) return;
    let disposed = false;
    let frame = 0;
    const measure = () => {
      if (disposed || !container.clientWidth) return;
      const content = svg.getBBox();
      let left = graph.nodes.length ? content.x : Infinity;
      let right = graph.nodes.length ? content.x + content.width : -Infinity;
      // Dropdowns use CSS pixels, while their anchors share the SVG's column slots.
      Array.from(controls.children).forEach((control, index) => {
        const center = columnPosition(index, columnControls.length) + 20;
        const halfWidth = control.getBoundingClientRect().width * chartWidth / container.clientWidth / 2;
        left = Math.min(left, center - halfWidth);
        right = Math.max(right, center + halfWidth);
      });
      if (!Number.isFinite(left) || !Number.isFinite(right)) return;
      const x = Math.floor(left) - 12;
      const width = Math.ceil(right) + 12 - x;
      setViewport(previous => {
        if (previous?.graph === graph) {
          const before = left - previous.x;
          const after = previous.x + previous.width - right;
          // Font hinting changes SVG text bounds slightly when its scale changes.
          // Keep a small inset tolerance instead of chasing those rounding changes.
          if (before >= 8 && after >= 8 && before <= 24 && after <= 24) return previous;
          if (previous.x === x && previous.width === width) return previous;
        }
        return { graph, x, width };
      });
    };
    measure();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(container);
    void document.fonts.ready.then(measure);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [graph, layout, columnControls.length, chartWidth, wrapLabels, responsiveControls]);
  const [hoverState, setHover] = useState<{
    graph: FlowGraph;
    selection: FlowSelection;
    x: number;
    y: number;
  } | null>(null);
  const [pinnedState, setPinned] = useState<{
    graph: FlowGraph;
    selection: FlowSelection;
  } | null>(null);
  const [highlightState, setHighlight] = useState<{
    graph: FlowGraph;
    selection: FlowSelection;
  } | null>(null);
  const hover = hoverState?.graph === graph ? hoverState : null;
  const pinned = pinnedState?.graph === graph ? pinnedState.selection : null;
  // Tooltips follow the pointer immediately; highlighting waits for intent.
  // Cancel pending changes whenever the pointer moves or the graph changes.
  useEffect(() => {
    if (pinned) return;
    const timer = window.setTimeout(
      () => setHighlight(hover ? { graph, selection: hover.selection } : null),
      hover ? 150 : 100,
    );
    return () => window.clearTimeout(timer);
  }, [hover, graph, pinned]);
  const highlight =
    highlightState?.graph === graph ? highlightState.selection : null;
  const active = pinned ?? highlight;
  const tooltip = showTooltips && hover ? renderDetails(hover.selection, true, pinned ?? undefined) : null;
  const clear = () => {
    setPinned(null);
    setHighlight(null);
    setHover(null);
  };
  const details = pinned && !renderSelection ? renderDetails(pinned, false) : null;
  const pin = (selection: FlowSelection) => {
    setPinned(
      pinned && flowSelectionKey(pinned) === flowSelectionKey(selection)
        ? null
        : { graph, selection },
    );
    setHover(null);
    setHighlight(null);
  };
  const relatedEdge = (source: string, target: string) =>
    !active ||
    (highlightedValue ? highlightedValue(active, source, target) > 0 :
    (active.kind === "node"
      ? active.id === source || active.id === target
      : active.source === source && active.target === target));
  const relatedNode = (id: string) =>
    !active || (highlightedValue && graph.links.some(link =>
      (link.source === id || link.target === id) && highlightedValue(active, link.source, link.target) > 0)) ||
    (active.kind === "edge"
      ? active.source === id || active.target === id
      : active.id === id ||
        graph.links.some(
          (link) =>
            (link.source === active.id && link.target === id) ||
            (link.target === active.id && link.source === id),
        ));
  const describeNode = (node: { id: string }, x: number, y: number) =>
    setHover({ graph, selection: { kind: "node", id: node.id }, x, y });
  return (
    <div
      className="space-y-3"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented && !(pinned && renderSelection)) {
          setHover(null);
          setPinned(null);
          setHighlight(null);
        }
      }}
    >
      <div className="rounded border border-border">
        {columnNavigation && canScroll && lastPosition > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-x-2 border-t px-2 text-xs">
            <button
              type="button"
              aria-label={scrollLabels?.previous ?? "Show previous flow column"}
              aria-controls={scrollerId}
              aria-disabled={atStart}
              onClick={() => scrollColumn(-1)}
              className="min-h-11 underline underline-offset-2 aria-disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-un-blue"
            >
              Previous
            </button>
            <span className="sr-only" aria-live="polite">Column {activeColumn + 1} of {columnCount}</span>
            <button
              type="button"
              aria-controls={scrollerId}
              onClick={focusColumn}
              className="min-h-11 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-un-blue"
            >
              Explore column {activeColumn + 1} of {columnCount}
            </button>
            <button
              type="button"
              aria-label={scrollLabels?.next ?? "Show next flow column"}
              aria-controls={scrollerId}
              aria-disabled={atEnd}
              onClick={() => scrollColumn(1)}
              className="min-h-11 underline underline-offset-2 aria-disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-un-blue"
            >
              Next
            </button>
          </div>
        )}
        <div
          id={scrollerId}
          ref={scroller}
          className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
          tabIndex={canScroll ? 0 : undefined}
          aria-label={canScroll ? (scrollLabels?.area ?? "Scrollable flow diagram") : undefined}
          role={canScroll ? "region" : undefined}
          onScroll={(event) => {
            const { scrollLeft, scrollWidth, clientWidth } = event.currentTarget;
            setScrollPosition(Math.max(0, Math.min(1, scrollLeft / Math.max(1, scrollWidth - clientWidth))));
          }}
        >
            <div ref={containerRef} className="min-w-[1000px]">
          <div ref={controlsRef} className={cn("relative", columnNotes?.some(Boolean) ? "h-16" : "h-10")}>
            {columnControls?.map((control, index) => (
              <div
                key={index}
                data-sankey-column={index}
                className={cn("absolute top-0 flex w-max -translate-x-1/2 flex-col items-center")}
                style={{
                  left: `${((columnPosition(index, columnControls.length) + 20 - viewX) / chartWidth) * 100}%`,
                }}
              >
                <div className={cn("flex h-10 items-end")}>{control}</div>
                {columnNotes?.[index] && (
                  <div role="note" className={cn(typography.caption, "mt-1 max-w-56 text-center text-muted-foreground")}>
                    {columnNotes[index]}
                  </div>
                )}
              </div>
            ))}
          </div>

          <svg
            ref={svgRef}
            viewBox={`${viewX} 0 ${chartWidth} ${layout.height}`}
            className="w-full"
            role="group"
            aria-label={ariaLabel}
          >
            {layout.links.map((link) => {
              const source = graph.nodes.find(
                (node) => node.id === link.source,
              )!;
              const target = graph.nodes.find(
                (node) => node.id === link.target,
              )!;
              const related = relatedEdge(link.source, link.target);
              const selection: FlowSelection = {
                kind: "edge",
                source: link.source,
                target: link.target,
              };
              const isPinned =
                !!pinned &&
                flowSelectionKey(pinned) === flowSelectionKey(selection);
              return (
                <path
                  key={`${link.source}/${link.target}`}
                  d={ribbon(link.x + linkGap, link.end - linkGap, link.sy, link.ty, active && highlightedValue ? link.h * Math.min(1, highlightedValue(active, link.source, link.target) / (link.positiveValue ?? link.value)) : link.h)}
                  fill={link.color}
                  opacity={related ? (linkOpacity ?? (active ? 0.65 : 0.3)) : 0.06}
                  className="cursor-pointer transition-opacity focus:stroke-black focus:stroke-2 focus:outline-none motion-reduce:transition-none"
                  role="button"
                  tabIndex={0}
                  aria-pressed={isPinned}
                  aria-label={describeLink(link.source, link.target, link.value, pinned ?? undefined)}
                  onClick={(event) => { event.currentTarget.focus(); pin(selection); }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      pin(selection);
                    }
                  }}
                  onFocus={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    setHover({
                      graph,
                      selection,
                      x: rect.x + rect.width / 2,
                      y: rect.y,
                    });
                  }}
                  onBlur={() => setHover(null)}
                  onMouseEnter={(event) =>
                    setHover({
                      graph,
                      selection,
                      x: event.clientX,
                      y: event.clientY,
                    })
                  }
                  onMouseLeave={() => setHover(null)}
                >
                  {showTooltips && <title>
                    {describeLink(link.source, link.target, link.value, pinned ?? undefined)}
                  </title>}
                </path>
              );
            })}
            {layout.nodes.map((node) => {
              const leftNet =
                Math.max(0, node.column === lastColumn ? node.spending : node.revenue) *
                layout.scale;
              const rightNet =
                Math.max(0, node.column === firstColumn ? node.revenue : node.spending) *
                layout.scale;
              const polygon = (left: number, right: number) =>
                `${node.x},${node.y} ${node.x + 40},${node.y} ${node.x + 40},${node.y + right} ${node.x},${node.y + left}`;
              const x = node.column === firstColumn ? node.x - 8 : node.x + 48;
              const labelLines = labels.get(node.id)!;
              return (
                <g
                  key={node.id}
                  id={`${scrollerId}-${node.id}`}
                  tabIndex={0}
                  role="button"
                  aria-pressed={
                    pinned?.kind === "node" && pinned.id === node.id
                  }
                  opacity={relatedNode(node.id) ? 1 : 0.3}
                  onClick={(event) => { event.currentTarget.focus(); pin({ kind: "node", id: node.id }); }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      pin({ kind: "node", id: node.id });
                    }
                  }}
                  aria-label={nodeDescription(node.id)}
                  className="cursor-pointer focus-visible:stroke-current focus-visible:stroke-2"
                  onMouseEnter={(event) =>
                    describeNode(node, event.clientX, event.clientY)
                  }
                  onMouseLeave={() => setHover(null)}
                  onFocus={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    describeNode(node, rect.x + rect.width / 2, rect.y);
                  }}
                  onBlur={() => setHover(null)}
                >
                  <rect
                    x={node.x - 2}
                    y={node.y}
                    width={44}
                    height={Math.max(
                      22,
                      node.left * layout.scale,
                      node.right * layout.scale,
                    )}
                    fill="transparent"
                  />
                  <polygon
                    points={polygon(
                      node.left * layout.scale,
                      node.right * layout.scale,
                    )}
                    fill="var(--background)"
                    stroke={
                      Math.max(
                        node.left * layout.scale - leftNet,
                        node.right * layout.scale - rightNet,
                      ) > 0.5
                        ? node.color
                        : "none"
                    }
                    strokeDasharray="3 2"
                    strokeWidth={1}
                  />
                  <polygon
                    points={polygon(leftNet, rightNet)}
                    fill={node.color}
                  />
                  <text
                    x={x}
                    y={node.y + 11}
                    textAnchor={node.column === firstColumn ? "end" : "start"}
                    fontSize={14}
                    fill="currentColor"
                    stroke="var(--background)"
                    strokeWidth={4}
                    paintOrder="stroke"
                    strokeLinejoin="round"
                  >
                    {labelLines.map((line, index) => <tspan key={index} x={x} dy={index ? 14 : 0}>{line}</tspan>)}
                  </text>
                  <text
                    x={x}
                    y={node.y + 24 + (labelLines.length - 1) * 14}
                    textAnchor={node.column === firstColumn ? "end" : "start"}
                    fontSize={12}
                    fill="currentColor"
                    stroke="var(--background)"
                    strokeWidth={4}
                    paintOrder="stroke"
                  >
                    {formatBudget(
                      node.column === firstColumn ? node.revenue : node.spending,
                    )}
                  </text>
                </g>
              );
            })}
          </svg>
            </div>
        </div>
      </div>
      {hover && tooltip && (
        <div
          className="pointer-events-none fixed z-50 max-h-[calc(100vh-16px)] w-80 max-w-[calc(100vw-16px)] overflow-hidden rounded-md border border-border bg-background p-3 shadow-lg"
          style={{
            left: Math.max(8, Math.min(hover.x + 12, window.innerWidth - 336)),
            top: Math.max(8, Math.min(hover.y + 12, window.innerHeight - 540)),
          }}
        >
          {tooltip}
        </div>
      )}
      {pinned && renderSelection?.(pinned, clear)}
      {details && (
        <section
          aria-label={selectionLabel}
          className="rounded border border-border p-4"
        >
          <div className="mb-3 flex items-center justify-between gap-4">
            <h3 className="font-semibold">{selectionLabel}</h3>
            <button
              type="button"
              className="rounded-full border border-border px-3 py-1 text-sm hover:bg-muted"
              onClick={() => {
                setPinned(null);
                setHighlight(null);
                setHover(null);
              }}
            >
              {clearLabel}
            </button>
          </div>
          {details}
        </section>
      )}
    </div>
  );
}
/** Wrap complete labels, including identifiers longer than the available line. */
function wrapLabel(label: string, maxLength: number): string[] {
  const lines: string[] = [];
  for (const word of label.trim().split(/\s+/)) {
    // A single long name or identifier must stay inside its label gutter too.
    const characters = Array.from(word);
    while (characters.length > maxLength) {
      lines.push(characters.splice(0, maxLength).join(""));
    }
    const rest = characters.join("");
    const last = lines.length - 1;
    if (last >= 0 && lines[last].length + rest.length + 1 <= maxLength) {
      lines[last] += " " + rest;
    } else if (rest) {
      lines.push(rest);
    }
  }
  return lines.length ? lines : [""];
}
