"use client";

import type { MouseEvent, ReactNode } from "react";
import { ArrowRight, ChevronRight, Info } from "lucide-react";
import { Tooltip } from "./tooltip";
import { cn } from "../lib/utils";

export interface FinancialBreakdownRowProps {
  label: string;
  badge?: ReactNode;
  value: ReactNode;
  bar: ReactNode;
  tooltip: ReactNode;
  interactiveTooltip?: boolean;
  depth?: number;
  expanded?: boolean;
  onToggle?: () => void;
  /**
   * What the toggle opens. "parts" (default): rows below this one in the
   * hierarchy, drawn with a chevron. "details": facts about this row only,
   * such as its funding split and sources, drawn with an info icon, so that
   * readers do not expect lower levels.
   */
  toggleKind?: "parts" | "details";
  /** The id of the element that the toggle shows. */
  controls?: string;
  /**
   * Link mode: the row opens the item's own view, such as its detail panel.
   * The label, bar and amount become one link with a trailing arrow. A
   * toggle, if given, stays a separate chevron button before the link and
   * opens the rows below in place; with `toggleKind: "details"` it is an
   * info button after the link instead. The row is one line: the label (two
   * lines on small screens, else one, with the full label as its title), the bar on a fixed track (bars stay comparable
   * across levels; pass a bar without its own height padding), the amount
   * and the arrow. The full label is visible, so link mode has no tooltip. `null` keeps this layout for a row in the same list
   * that has no view of its own: no link and no arrow.
   */
  href?: string | null;
  /** Called on a plain click of the link (the caller may prevent default). */
  onOpen?: (event: MouseEvent<HTMLAnchorElement>) => void;
  /** Screen-reader text at the end of the link name, e.g. "open details". */
  openLabel?: string;
  /**
   * Link mode: keep the chevron column when this row has no toggle, so that
   * labels line up with sibling rows that have one (default). Set false when
   * no row of the list has parts.
   */
  reserveToggle?: boolean;
  /**
   * Link mode: keep the info-button column at the end when this row has no
   * details toggle, so that arrows line up with sibling rows that have one.
   */
  reserveDetails?: boolean;
  /** Extra attributes for the link, e.g. a data key to find it again. */
  linkProps?: Record<`data-${string}`, string>;
  children?: ReactNode;
}

const TOGGLE_DISC =
  "flex size-6 shrink-0 items-center justify-center rounded-full bg-un-blue/10 text-un-blue";

/** Compact hierarchy row; callers retain financial calculations and tree state. */
export function FinancialBreakdownRow({
  label,
  badge,
  value,
  bar,
  tooltip,
  interactiveTooltip = false,
  depth = 0,
  expanded,
  onToggle,
  toggleKind = "parts",
  controls,
  href,
  onOpen,
  openLabel,
  reserveToggle = true,
  reserveDetails = false,
  linkProps,
  children,
}: FinancialBreakdownRowProps) {
  // Link mode with details: the link opens the item's view; a trailing info
  // button shows facts about this row (such as its sources) in place.
  const detailsToggle = Boolean(onToggle) && toggleKind === "details";
  const partsToggle = Boolean(onToggle) && !detailsToggle;
  // Columns: chevron (or its empty slot), the row, info button (or its slot).
  const leading = partsToggle || reserveToggle;
  const trailing = detailsToggle || reserveDetails;
  if (href !== undefined)
    return (
      <li>
        <div
          className={cn(
            "grid items-center",
            leading && trailing
              ? "grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] gap-x-0.5 sm:grid-cols-[2rem_minmax(0,1fr)_2rem]"
              : trailing
                ? "grid-cols-[minmax(0,1fr)_2.5rem] gap-x-0.5 sm:grid-cols-[minmax(0,1fr)_2rem]"
                : leading
                  ? "grid-cols-[2.5rem_minmax(0,1fr)] gap-x-0.5 sm:grid-cols-[2rem_minmax(0,1fr)]"
                  : "grid-cols-[minmax(0,1fr)]",
          )}
          style={{ paddingInlineStart: `${depth * 0.75}rem` }}
        >
          {partsToggle ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={expanded ? controls : undefined}
              aria-label={`Parts of ${label}`}
              onClick={onToggle}
              className="group/toggle flex size-10 items-center justify-center justify-self-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-un-blue sm:size-8"
            >
              <span
                className={cn(
                  TOGGLE_DISC,
                  "group-hover/toggle:bg-un-blue group-hover/toggle:text-un-white",
                  expanded && "bg-un-blue text-un-white",
                )}
              >
                <ChevronRight
                  aria-hidden="true"
                  className={cn(
                    "size-4 transition-transform motion-reduce:transition-none",
                    expanded && "rotate-90",
                  )}
                />
              </span>
            </button>
          ) : (
            leading && <span aria-hidden="true" />
          )}
          {(() => {
              const content = (
                <>
                  <span className="flex min-w-0 items-center gap-1.5 leading-tight">
                    {badge}
                    <span
                      // One line from sm, as rows without links; the hover
                      // title and the link name keep the full label.
                      title={typeof label === "string" ? label : undefined}
                      className={cn(
                        "line-clamp-2 break-words sm:line-clamp-1",
                        href !== null && "group-hover:underline",
                      )}
                    >
                      {label}
                    </span>
                  </span>
                  {/* A fixed track, so bars compare across levels. */}
                  <span className="block">{bar}</span>
                  <span className="justify-self-end text-xs whitespace-nowrap tabular-nums">
                    {value}
                    {href !== null && openLabel && (
                      <span className="sr-only"> {openLabel}</span>
                    )}
                  </span>
                  {href !== null ? (
                    <ArrowRight
                      aria-hidden="true"
                      className="size-3.5 text-gray-400 group-hover:text-un-blue rtl:-scale-x-100"
                    />
                  ) : (
                    <span aria-hidden="true" />
                  )}
                </>
              );
              const className = cn(
                "text-xs font-normal",
                // One line, as compact as rows without links: label, bar, amount, arrow.
                "group grid min-h-10 w-full min-w-0 grid-cols-[minmax(0,1fr)_4rem_auto_0.875rem] items-center gap-x-2 rounded-sm px-1 py-0.5 text-start text-foreground no-underline sm:min-h-8 sm:grid-cols-[minmax(0,1fr)_5rem_auto_0.875rem] sm:gap-x-3",
                href !== null &&
                  "hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue",
              );
              return href === null ? (
                <div className={className}>
                  {content}
                </div>
              ) : (
                <a
                  href={href}
                  onClick={onOpen}
                  {...linkProps}
                  className={className}
                >
                  {content}
                </a>
              );
            })()}
          {reserveDetails && !detailsToggle && <span aria-hidden="true" />}
          {detailsToggle && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={expanded ? controls : undefined}
              aria-label={`Details of ${label}`}
              onClick={onToggle}
              className="group/toggle flex size-10 items-center justify-center justify-self-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-un-blue sm:size-8"
            >
              {/* Quiet until used: one per row, beside the row's arrow. */}
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-gray-500",
                  "group-hover/toggle:bg-un-blue/10 group-hover/toggle:text-un-blue",
                  expanded && "bg-un-blue text-un-white group-hover/toggle:bg-un-blue group-hover/toggle:text-un-white",
                )}
              >
                <Info aria-hidden="true" className="size-3.5" />
              </span>
            </button>
          )}
        </div>
        {expanded && children}
      </li>
    );
  const Row = onToggle ? "button" : "div";
  return (
    <li>
      <div style={{ paddingInlineStart: `${depth * 0.75}rem` }}>
        <Tooltip width={380} content={tooltip} interactive={interactiveTooltip}>
          <Row
            type={onToggle ? "button" : undefined}
            tabIndex={onToggle ? undefined : 0}
            aria-expanded={onToggle ? expanded : undefined}
            aria-controls={onToggle && expanded ? controls : undefined}
            onClick={onToggle}
            className={cn(
              "text-xs font-normal",
              "group grid min-h-8 w-full min-w-0 grid-cols-[1.5rem_minmax(0,1fr)_4rem_5.5rem] items-center gap-x-2 rounded-sm px-1 py-0.5 text-start hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue sm:grid-cols-[1.5rem_minmax(0,1fr)_5rem_6rem] sm:gap-x-3",
            )}
          >
            {onToggle ? (
              <span className={cn(TOGGLE_DISC, "group-hover:bg-un-blue group-hover:text-un-white")}>
                {toggleKind === "details" ? (
                  <Info aria-hidden="true" className="size-3.5" />
                ) : (
                  <ChevronRight
                    aria-hidden="true"
                    className={cn(
                      "size-4 transition-transform",
                      expanded && "rotate-90",
                    )}
                  />
                )}
              </span>
            ) : (
              <span className="size-6" aria-hidden="true" />
            )}
            <span className="flex min-w-0 items-center gap-1.5 leading-tight text-foreground">
              {badge}
              <span className="truncate">{label}</span>
            </span>
            {bar}
            <span
              className="justify-self-end text-xs whitespace-nowrap text-foreground tabular-nums"
            >
              {value}
            </span>
          </Row>
        </Tooltip>
      </div>
      {expanded && children}
    </li>
  );
}
